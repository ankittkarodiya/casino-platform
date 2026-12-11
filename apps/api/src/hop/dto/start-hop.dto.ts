import { IsIn, IsInt, Max, Min } from 'class-validator';
import type { Difficulty } from '../hop.logic';

export class StartHopDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  @IsIn(['easy', 'medium', 'hard'])
  difficulty!: Difficulty;
}