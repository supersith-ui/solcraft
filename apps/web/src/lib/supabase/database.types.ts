export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      design_components: {
        Row: {
          catalog_product_id: string | null;
          created_at: string;
          id: string;
          kind: string;
          kind_version: number;
          label: string;
          properties: NonNullable<Json>;
          version_id: string;
        };
        ComputedFields: never;
        Insert: {
          catalog_product_id?: string | null;
          created_at?: string;
          id: string;
          kind: string;
          kind_version: number;
          label: string;
          properties?: NonNullable<Json>;
          version_id: string;
        };
        Update: {
          catalog_product_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          kind_version?: number;
          label?: string;
          properties?: NonNullable<Json>;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'design_components_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: false;
            referencedRelation: 'project_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      design_connections: {
        Row: {
          cable_assembly_id: string | null;
          created_at: string;
          id: string;
          source_component_id: string;
          source_port_id: string;
          target_component_id: string;
          target_port_id: string;
          version_id: string;
        };
        ComputedFields: never;
        Insert: {
          cable_assembly_id?: string | null;
          created_at?: string;
          id: string;
          source_component_id: string;
          source_port_id: string;
          target_component_id: string;
          target_port_id: string;
          version_id: string;
        };
        Update: {
          cable_assembly_id?: string | null;
          created_at?: string;
          id?: string;
          source_component_id?: string;
          source_port_id?: string;
          target_component_id?: string;
          target_port_id?: string;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'design_connections_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: false;
            referencedRelation: 'project_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'design_connections_version_id_source_component_id_fkey';
            columns: ['version_id', 'source_component_id'];
            isOneToOne: false;
            referencedRelation: 'design_components';
            referencedColumns: ['version_id', 'id'];
          },
          {
            foreignKeyName: 'design_connections_version_id_target_component_id_fkey';
            columns: ['version_id', 'target_component_id'];
            isOneToOne: false;
            referencedRelation: 'design_components';
            referencedColumns: ['version_id', 'id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_versions: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          label: string | null;
          project_id: string;
          published_at: string | null;
          revision: number;
          schema_version: number;
          status: Database['public']['Enums']['version_status'];
          updated_at: string;
          version_number: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          label?: string | null;
          project_id: string;
          published_at?: string | null;
          revision?: number;
          schema_version?: number;
          status: Database['public']['Enums']['version_status'];
          updated_at?: string;
          version_number: number;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          label?: string | null;
          project_id?: string;
          published_at?: string | null;
          revision?: number;
          schema_version?: number;
          status?: Database['public']['Enums']['version_status'];
          updated_at?: string;
          version_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'project_versions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'project_versions_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      projects: {
        Row: {
          country_code: string;
          created_at: string;
          description: string;
          draft_version_id: string | null;
          id: string;
          name: string;
          owner_id: string;
          updated_at: string;
          visibility: Database['public']['Enums']['project_visibility'];
        };
        ComputedFields: never;
        Insert: {
          country_code?: string;
          created_at?: string;
          description?: string;
          draft_version_id?: string | null;
          id?: string;
          name: string;
          owner_id: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['project_visibility'];
        };
        Update: {
          country_code?: string;
          created_at?: string;
          description?: string;
          draft_version_id?: string | null;
          id?: string;
          name?: string;
          owner_id?: string;
          updated_at?: string;
          visibility?: Database['public']['Enums']['project_visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'projects_draft_version_fk';
            columns: ['draft_version_id'];
            isOneToOne: false;
            referencedRelation: 'project_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'projects_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      visual_layouts: {
        Row: {
          created_at: string;
          layout: NonNullable<Json>;
          schema_version: number;
          updated_at: string;
          version_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          layout: NonNullable<Json>;
          schema_version?: number;
          updated_at?: string;
          version_id: string;
        };
        Update: {
          created_at?: string;
          layout?: NonNullable<Json>;
          schema_version?: number;
          updated_at?: string;
          version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'visual_layouts_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: true;
            referencedRelation: 'project_versions';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_edit_version: { Args: { p_version_id: string }; Returns: boolean };
      can_read_version: { Args: { p_version_id: string }; Returns: boolean };
      create_snapshot: { Args: { p_label?: string; p_project_id: string; p_publish?: boolean }; Returns: string };
      is_project_owner: { Args: { p_project_id: string }; Returns: boolean };
      save_draft: {
        Args: {
          p_components: Json;
          p_connections: Json;
          p_expected_revision: number;
          p_layout: Json;
          p_project_id: string;
        };
        Returns: number;
      };
    };
    Enums: {
      project_visibility: 'private' | 'public';
      version_status: 'draft' | 'snapshot' | 'published';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      project_visibility: ['private', 'public'],
      version_status: ['draft', 'snapshot', 'published'],
    },
  },
} as const;
