import { IsOptional, IsString, Matches } from 'class-validator';

export class RotateSeedDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{1,64}$/, {
    message:
      'clientSeed must be 1-64 characters: letters, numbers, dash and underscore',
  })
  clientSeed?: string;
}