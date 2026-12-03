export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          display_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      collab_documents: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          content: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title?: string;
          content?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          title?: string;
          content?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collab_documents_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      collab_document_shares: {
        Row: {
          document_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          document_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: {
          document_id?: string;
          user_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collab_document_shares_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "collab_documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collab_document_shares_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_collab_document: {
        Args: { p_title: string; p_content: string };
        Returns: Array<{
          id: string;
          owner_id: string;
          title: string;
          content: string;
          created_at: string;
          updated_at: string;
        }>;
      };
      share_document_with_email: {
        Args: { p_document_id: string; p_email: string };
        Returns: Array<{
          user_id: string;
          email: string;
          display_name: string;
        }>;
      };
      list_document_shares: {
        Args: { p_document_id: string };
        Returns: Array<{
          user_id: string;
          email: string;
          display_name: string;
          created_at: string;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
