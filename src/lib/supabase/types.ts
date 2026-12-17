export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PlanCode = "free" | "pro" | "business";
export type ProjectStatus = "draft" | "generating" | "published" | "error";
export type MessageRole = "user" | "assistant" | "system";
export type TransactionType =
  | "grant"
  | "spend"
  | "refund"
  | "reset"
  | "adjustment";

export type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string;
  plan: PlanCode;
  credits_balance: number;
  credits_period_start: string;
  credits_period_end: string;
  created_at: string;
  updated_at: string;
};

export type PlanRow = {
  code: PlanCode;
  name_ar: string;
  name_en: string;
  price_sar: number;
  monthly_credits: number;
  max_projects: number;
  sort_order: number;
  created_at: string;
};

export type ProjectRow = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  slug: string | null;
  is_generating: boolean;
  generation_started_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectFileRow = {
  id: string;
  project_id: string;
  file_path: string;
  file_content: string;
  created_at: string;
  updated_at: string;
};

export type ProjectVersionRow = {
  id: string;
  project_id: string;
  version_number: number;
  snapshot: Json;
  label: string | null;
  summary: string | null;
  created_at: string;
};

export type ConversationRow = {
  id: string;
  project_id: string;
  user_id: string;
  created_at: string;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  metadata: Json | null;
  created_at: string;
};

export type UsageTransactionRow = {
  id: string;
  user_id: string;
  project_id: string | null;
  amount: number;
  transaction_type: TransactionType;
  description: string;
  balance_after: number;
  metadata: Json;
  created_at: string;
};

export type BrandProfileRow = {
  user_id: string;
  business_name: string | null;
  business_description: string | null;
  tone_of_voice: string | null;
  brand_colors: string[];
  typography: string[];
  logo_url: string | null;
  design_style: string | null;
  preferred_layouts: string[];
  image_style: string | null;
  language_preferences: string | null;
  approved_decisions: string[];
  updated_at: string;
};

export type ProjectPublicationRow = {
  id: string;
  project_id: string;
  version_id: string;
  slug: string;
  status: "published" | "unpublished";
  provider: string;
  url: string;
  published_at: string;
  created_at: string;
  updated_at: string;
};

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        {
          id: string;
          email: string;
          full_name?: string | null;
          plan?: PlanCode;
          credits_balance?: number;
          credits_period_start?: string;
          credits_period_end?: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          full_name?: string | null;
          email?: string;
          plan?: PlanCode;
          credits_balance?: number;
          credits_period_start?: string;
          credits_period_end?: string;
          updated_at?: string;
        }
      >;
      plans: Table<
        PlanRow,
        {
          code: PlanCode;
          name_ar: string;
          name_en: string;
          price_sar: number;
          monthly_credits: number;
          max_projects: number;
          sort_order?: number;
          created_at?: string;
        },
        Partial<PlanRow>
      >;
      projects: Table<
        ProjectRow,
        {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          status?: ProjectStatus;
          slug?: string | null;
          is_generating?: boolean;
          generation_started_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          description?: string | null;
          status?: ProjectStatus;
          slug?: string | null;
          is_generating?: boolean;
          generation_started_at?: string | null;
          updated_at?: string;
        }
      >;
      project_files: Table<
        ProjectFileRow,
        {
          id?: string;
          project_id: string;
          file_path: string;
          file_content: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          file_path?: string;
          file_content?: string;
          updated_at?: string;
        }
      >;
      project_versions: Table<
        ProjectVersionRow,
        {
          id?: string;
          project_id: string;
          version_number: number;
          snapshot: Json;
          label?: string | null;
          summary?: string | null;
          created_at?: string;
        },
        {
          label?: string | null;
          summary?: string | null;
        }
      >;
      conversations: Table<
        ConversationRow,
        {
          id?: string;
          project_id: string;
          user_id: string;
          created_at?: string;
        },
        never
      >;
      messages: Table<
        MessageRow,
        {
          id?: string;
          conversation_id: string;
          role: MessageRole;
          content: string;
          metadata?: Json | null;
          created_at?: string;
        },
        {
          content?: string;
          metadata?: Json | null;
        }
      >;
      usage_transactions: Table<
        UsageTransactionRow,
        {
          id?: string;
          user_id: string;
          project_id?: string | null;
          amount: number;
          transaction_type: TransactionType;
          description: string;
          balance_after: number;
          metadata?: Json;
          created_at?: string;
        },
        never
      >;
      project_publications: Table<
        ProjectPublicationRow,
        {
          id?: string;
          project_id: string;
          version_id: string;
          slug: string;
          status?: "published" | "unpublished";
          provider?: string;
          url: string;
          published_at?: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          version_id?: string;
          slug?: string;
          status?: "published" | "unpublished";
          provider?: string;
          url?: string;
          published_at?: string;
          updated_at?: string;
        }
      >;
      brand_profiles: Table<
        BrandProfileRow,
        Omit<BrandProfileRow, "updated_at"> & { updated_at?: string },
        Partial<Omit<BrandProfileRow, "user_id">>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      ensure_credit_period: {
        Args: Record<string, never>;
        Returns: ProfileRow;
      };
      spend_credits: {
        Args: {
          p_project_id: string | null;
          p_amount: number;
          p_type: TransactionType;
          p_description: string;
          p_metadata?: Json;
        };
        Returns: { balance: number; transaction_id: string };
      };
      admin_grant_credits: {
        Args: {
          p_user_id: string;
          p_amount: number;
          p_type: TransactionType;
          p_description: string;
          p_metadata?: Json;
        };
        Returns: { balance: number; transaction_id: string };
      };
      commit_project_files: {
        Args: {
          p_project_id: string;
          p_upserts: Json;
          p_deletes: string[];
          p_label: string;
          p_summary: string;
          p_metadata?: Json;
        };
        Returns: { version_number: number };
      };
      duplicate_project: {
        Args: { p_project_id: string; p_name: string };
        Returns: string;
      };
      check_rate_limit: {
        Args: {
          p_key: string;
          p_limit: number;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
