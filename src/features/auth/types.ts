export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
};

export type AuthUser = {
  id: number;
  email: string;
  name: string;
};

export type AuthResult = {
  token: string;
  access_token: string;
  refresh_token: string;
  user: AuthUser;
};
