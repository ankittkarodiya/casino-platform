import { IsInt, Max, Min } from 'class-validator';

export class SlotsDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;
}