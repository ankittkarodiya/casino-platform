import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ROULETTE_KINDS, type RouletteKind } from '../games.logic';

export class RouletteDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  @IsIn(ROULETTE_KINDS)
  kind!: RouletteKind;

  // Only for kind "straight": the single number you bet on
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(36)
  number?: number;
}