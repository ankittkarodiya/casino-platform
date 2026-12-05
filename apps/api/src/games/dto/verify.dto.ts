import { IsInt, IsString, Matches, Min } from 'class-validator';

export class VerifyDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/, { message: 'serverSeed must be 64 hex characters' })
  serverSeed!: string;

  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{1,64}$/)
  clientSeed!: string;

  @IsInt()
  @Min(0)
  nonce!: number;
}