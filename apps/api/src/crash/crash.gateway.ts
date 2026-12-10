import { Inject, OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { eq } from 'drizzle-orm';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { users } from '../database/schema';
import { CrashEngine } from './crash.engine';

// The loudspeaker: forwards what the engine announces. Round events go to everyone,
// but a player's own bet and cash-out go only to that player's browser.
@WebSocketGateway()
export class CrashGateway implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy {
  @WebSocketServer() server!: Server;
  private sub?: Subscription;

  constructor(
    private readonly engine: CrashEngine,
    private readonly jwt: JwtService,
    @Inject(DRIZZLE) private readonly db: Database,
  ) {}

  afterInit() {
    this.sub = this.engine.events.subscribe(({ event, data, userId }) => {
      const room = userId ? `user:${userId}` : 'crash';
      this.server.to(room).emit(event, data);
    });
  }

  async handleConnection(client: Socket) {
    try {
      const token = (client.handshake.auth as { token?: string }).token;
      if (!token) throw new Error('missing token');
      const payload = await this.jwt.verifyAsync<{ sub: string; sid?: string }>(token);

      // Same rules as the normal API: active account and the current sign-in only
      const [user] = await this.db
        .select({ status: users.status, sessionId: users.sessionId })
        .from(users)
        .where(eq(users.id, payload.sub))
        .limit(1);
      if (!user || user.status !== 'active' || !payload.sid || user.sessionId !== payload.sid) {
        throw new Error('session ended');
      }

      await client.join('crash'); // only verified users get the round broadcasts
      await client.join(`user:${payload.sub}`); // and their own private messages
      client.emit('crash:snapshot', this.engine.snapshot(payload.sub));
    } catch {
      client.disconnect(true);
    }
  }

  onModuleDestroy() {
    this.sub?.unsubscribe();
  }
}