import { IsIn } from 'class-validator';

export class UpdateStatusDto {
  @IsIn(['active', 'suspended'])
  status!: 'active' | 'suspended';
}