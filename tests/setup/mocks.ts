import { vi } from "vitest";

process.env.DATABASE_URL ??= "postgres://postgres:postgres@127.0.0.1:5434/ems";
Object.assign(process.env, { NODE_ENV: "test" });

export const TEST_USER_ID = "11111111-1111-4111-8111-111111111111";
export const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";

/** Which user the mocked auth layer returns; tests can switch it to prove isolation. */
export const authState = { userId: TEST_USER_ID as string | null };

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }), notFound: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  getUser: async () => (authState.userId ? { id: authState.userId, email: "test@example.com" } : null),
  requireUser: async () => {
    if (!authState.userId) throw new Error("REDIRECT:/login");
    return { id: authState.userId, email: "test@example.com" };
  },
  requireUserId: async () => authState.userId,
  ensureProfile: async () => {},
  localDevUser: () => null,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { updateUser: async () => ({ data: null, error: null }), getUser: async () => ({ data: { user: null } }) },
    storage: {
      from: () => ({
        remove: async () => ({ data: null, error: null }),
        list: async () => ({ data: [], error: null }),
        createSignedUploadUrl: async () => ({ data: null, error: { message: "no storage in tests" } }),
        createSignedUrl: async () => ({ data: null, error: { message: "no storage in tests" } }),
      }),
    },
  }),
}));
