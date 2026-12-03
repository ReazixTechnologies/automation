export const ROLES = ['ADMIN', 'TEACHER', 'STUDENT'] as const;

export type Role = (typeof ROLES)[number];

/** The user shape the API returns. It never contains password material. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
  remember: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: Exclude<Role, 'ADMIN'>;
  acceptedTerms: true;
  // Required by the server when role is STUDENT.
  prn?: string;
  rollNumber?: string;
  mobile?: string;
  department?: string;
  course?: string;
  year?: string;
  division?: string;
}

export interface RegisterResult {
  user: AuthUser;
  requiresApproval: boolean;
  message: string;
}
