import crypto from 'crypto';
import { UserRepository, RefreshTokenRepository } from './auth.repository';
import { CandidateProfile } from '../../database/models/candidate-profile.model';
import { RecruiterProfile } from '../../database/models/recruiter-profile.model';
import { ApiError } from '../../utils/api-error';
import { generateAccessToken, generateRefreshToken, blacklistToken } from '../../utils/token';
import { logger } from '../../config/logger';

export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository
  ) {}

  public async register(email: string, passwordHash: string, role: 'candidate' | 'recruiter' | 'admin') {
    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw ApiError.conflict('Email is already registered.');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const user = await this.userRepository.create({
      email,
      passwordHash, // Note: passwordHash is hashed in pre-save mongoose hook
      role,
      isVerified: false,
      verificationToken,
    });

    // Initialize profile based on role
    if (role === 'candidate') {
      await CandidateProfile.create({ userId: user._id, skills: [], experience: [], education: [], projects: [], certifications: [] });
    } else if (role === 'recruiter') {
      await RecruiterProfile.create({ userId: user._id, company: 'Draft Company', position: 'Draft Position' });
    }

    logger.info(`👤 User registered successfully: ${email} [Role: ${role}]`);

    // In a real application, you would send an email here.
    // For development, we log the verification token.
    logger.debug(`📧 Verification token for ${email}: ${verificationToken}`);

    return {
      message: 'Registration successful. Please verify your email to continue.',
      email: user.email,
    };
  }

  public async login(email: string, password: string) {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password.');
    }

    if (!user.isVerified) {
      throw ApiError.forbidden('Please verify your email address before logging in.');
    }

    const payload = { userId: user._id.toString(), role: user.role };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Save refresh token in DB
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Matches 7d token life

    await this.refreshTokenRepository.create({
      userId: user._id,
      token: refreshToken,
      expiresAt,
    });

    logger.info(`🔓 User logged in successfully: ${email}`);

    return {
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
      },
      accessToken,
      refreshToken,
    };
  }

  public async refresh(token: string) {
    const dbToken = await this.refreshTokenRepository.findByToken(token);
    if (!dbToken || dbToken.expiresAt < new Date()) {
      throw ApiError.unauthorized('Invalid or expired refresh token.');
    }

    const user = await this.userRepository.findById(dbToken.userId.toString());
    if (!user) {
      throw ApiError.unauthorized('User associated with token not found.');
    }

    const payload = { userId: user._id.toString(), role: user.role };
    const accessToken = generateAccessToken(payload);

    return {
      accessToken,
    };
  }

  public async logout(accessToken: string, refreshToken?: string) {
    if (refreshToken) {
      await this.refreshTokenRepository.deleteMany({ token: refreshToken });
    }
    await blacklistToken(accessToken);
    logger.info('🔒 User logged out, token blacklisted.');
    return { message: 'Logged out successfully.' };
  }

  public async verifyEmail(token: string) {
    const user = await this.userRepository.findByVerificationToken(token);
    if (!user) {
      throw ApiError.badRequest('Invalid or expired verification token.');
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    logger.info(`📧 Email verified for user: ${user.email}`);
    return { message: 'Email verified successfully.' };
  }

  public async forgotPassword(email: string) {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      // Return success anyway to prevent email enumeration
      return { message: 'If that email exists, we have sent a reset password link.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour expiration
    await user.save();

    logger.debug(`🔑 Reset Password token for ${email}: ${resetToken}`);

    // Real mail send goes here

    return { message: 'If that email exists, we have sent a reset password link.' };
  }

  public async resetPassword(token: string, newPassword: string) {
    const user = await this.userRepository.findByResetToken(token);
    if (!user) {
      throw ApiError.badRequest('Invalid or expired password reset token.');
    }

    // Set new password (pre-save hook hashes it)
    user.passwordHash = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Revoke all existing sessions for this user on password reset
    await this.refreshTokenRepository.deleteByUser(user._id.toString());

    logger.info(`🔑 Password reset successfully for user: ${user.email}`);
    return { message: 'Password reset successfully. You can now login.' };
  }
}
export default AuthService;
