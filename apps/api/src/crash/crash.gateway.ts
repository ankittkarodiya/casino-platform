import { OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { CrashEngine } from './crash.engine';

// The loudspeaker: forwards everything the engine announces to logged-in browsers
@WebSocketGateway()
export class CrashGateway implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy {
  @WebSocketServer() server!: Server;
  private sub?: Subscription;

  constructor(
    private readonly engine: CrashEngine,
    private readonly jwt: JwtService,
  ) {}

  afterInit() {
    this.sub = this.engine.events.subscribe(({ event, data }) => {
      this.server.to('crash').emit(event, data);
    });
  }

  async handleConnection(client: Socket) {
    try {
      const token = (client.handshake.auth as { token?: string }).token;
      if (!token) throw new Error('missing token');
      await this.jwt.verifyAsync(token);
      await client.join('crash'); // only verified users get the broadcasts
      client.emit('crash:snapshot', this.engine.snapshot());
    } catch {
      client.disconnect(true);
    }
  }

  onModuleDestroy() {
    this.sub?.unsubscribe();
  }
}