import { IsInt, IsNumber, Max, Min } from 'class-validator';

export class LimboDto {
  @IsInt()
  @Min(10)
  @Max(1000000)
  bet!: number;

  // The multiplier you want to reach, e.g. 2.5
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1.1)
  @Max(1000)
  target!: number;
}