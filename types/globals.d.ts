export {}

// Create a type for the Roles
export type Roles = "admin" | "manager" | "assistant_manager" | "user";

declare global {
  interface CustomJwtSessionClaims {
    metadata: {
      role?: Roles
    }
  }
}