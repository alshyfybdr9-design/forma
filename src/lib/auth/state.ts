export type AuthState = {
  status: "idle" | "error" | "success";
  code?: string;
  message?: string;
  email?: string;
};

export const initialAuthState: AuthState = { status: "idle" };
