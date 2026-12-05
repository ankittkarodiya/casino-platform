import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class TransferDto {
  @IsUUID()
  playerId!: string;

  @IsInt()
  @Min(1)
  @Max(1000000000)
  amount!: number;
}