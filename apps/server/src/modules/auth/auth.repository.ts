import { BaseRepository } from '../../database/base.repository';
import { User, IUser } from '../../database/models/user.model';
import { RefreshToken, IRefreshToken } from '../../database/models/refresh-token.model';

export class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(User);
  }

  public async findByEmail(email: string): Promise<IUser | null> {
    return this.model.findOne({ email }).exec();
  }

  public async findByVerificationToken(token: string): Promise<IUser | null> {
    return this.model.findOne({ verificationToken: token }).exec();
  }

  public async findByResetToken(token: string): Promise<IUser | null> {
    return this.model.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: new Date() },
    }).exec();
  }
}

export class RefreshTokenRepository extends BaseRepository<IRefreshToken> {
  constructor() {
    super(RefreshToken);
  }

  public async findByToken(token: string): Promise<IRefreshToken | null> {
    return this.model.findOne({ token }).exec();
  }

  public async deleteByUser(userId: string): Promise<any> {
    return this.model.deleteMany({ userId }).exec();
  }
}
