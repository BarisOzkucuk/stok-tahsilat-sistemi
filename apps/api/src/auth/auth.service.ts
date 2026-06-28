import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { verify } from '@node-rs/argon2';
import { JwtPayload } from '../common/types/auth';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async signTokens(payload: JwtPayload) {
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      expiresIn: Number(this.config.get('JWT_ACCESS_TTL') ?? 900),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: Number(this.config.get('JWT_REFRESH_TTL') ?? 604800),
    });
    return { accessToken, refreshToken };
  }

  async login(username: string, password: string) {
    const user = await this.users.findByUsername(username);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Geçersiz kimlik bilgileri');
    }
    const ok = await verify(user.passwordHash, password);
    if (!ok) {
      throw new UnauthorizedException('Geçersiz kimlik bilgileri');
    }

    const payload: JwtPayload = { sub: user.id, username: user.username, role: user.role };
    const tokens = await this.signTokens(payload);
    return {
      user: { id: user.id, name: user.name, username: user.username, role: user.role },
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Geçersiz refresh token');
    }
    const accessToken = await this.jwt.signAsync(
      { sub: payload.sub, username: payload.username, role: payload.role },
      {
        secret: this.config.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: Number(this.config.get('JWT_ACCESS_TTL') ?? 900),
      },
    );
    return { accessToken };
  }
}
