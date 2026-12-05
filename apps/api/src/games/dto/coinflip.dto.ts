import { IsIn, IsInt, Max, Min } from 'class-validator';

export class CoinflipDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  @IsIn(['heads', 'tails'])
  choice!: 'heads' | 'tails';
}