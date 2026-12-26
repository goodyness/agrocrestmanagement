export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          branch_id: string | null
          created_at: string | null
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          branch_id?: string | null
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          branch_id?: string | null
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notes: {
        Row: {
          branch_id: string | null
          content: string
          created_at: string
          created_by: string
          id: string
          image_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          content: string
          created_at?: string
          created_by: string
          id?: string
          image_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          image_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_chat_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      anomaly_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          alert_type: string
          baseline_value: number
          branch_id: string | null
          created_at: string
          description: string | null
          id: string
          is_acknowledged: boolean
          metric_value: number
          severity: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type: string
          baseline_value?: number
          branch_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_acknowledged?: boolean
          metric_value?: number
          severity?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type?: string
          baseline_value?: number
          branch_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_acknowledged?: boolean
          metric_value?: number
          severity?: string
        }
        Relationships: [
          {
            foreignKeyName: "anomaly_alerts_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anomaly_alerts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_trail: {
        Row: {
          after_data: Json | null
          before_data: Json | null
          branch_id: string | null
          changed_by: string | null
          created_at: string
          id: string
          operation: string
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          after_data?: Json | null
          before_data?: Json | null
          branch_id?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          operation: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          after_data?: Json | null
          before_data?: Json | null
          branch_id?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          operation?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          branch_id: string | null
          created_at: string
          id: string
          is_active: boolean
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          updated_at?: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_acceptances: {
        Row: {
          accepted_budget: number | null
          admin_contribution_snapshot: number
          batch_id: string
          created_at: string
          id: string
          notes: string | null
          partner_contribution: number
          partner_id: string
          resolved_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_budget?: number | null
          admin_contribution_snapshot?: number
          batch_id: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_contribution?: number
          partner_id: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_budget?: number | null
          admin_contribution_snapshot?: number
          batch_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_contribution?: number
          partner_id?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_acceptances_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_acceptances_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_availability_events: {
        Row: {
          batch_id: string
          changed_by: string | null
          changed_by_role: string | null
          created_at: string
          event_type: string
          from_status: string | null
          id: string
          metadata: Json | null
          notes: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          changed_by?: string | null
          changed_by_role?: string | null
          created_at?: string
          event_type: string
          from_status?: string | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          to_status?: string | null
        }
        Update: {
          batch_id?: string
          changed_by?: string | null
          changed_by_role?: string | null
          created_at?: string
          event_type?: string
          from_status?: string | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_availability_events_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_closures: {
        Row: {
          batch_id: string
          created_at: string
          expense_note: string | null
          expenses_snapshot: NonNullable<Json>
          id: string
          initial_birds: number
          other_cost: number
          purchase_cost: number
          report_note: string | null
          sale_lines: NonNullable<Json>
          sales_snapshot: NonNullable<Json>
          submitted_at: string
          submitted_by: string | null
          survived_birds: number
          totals: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          expense_note?: string | null
          expenses_snapshot?: NonNullable<Json>
          id?: string
          initial_birds?: number
          other_cost?: number
          purchase_cost?: number
          report_note?: string | null
          sale_lines?: NonNullable<Json>
          sales_snapshot?: NonNullable<Json>
          submitted_at?: string
          submitted_by?: string | null
          survived_birds?: number
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          expense_note?: string | null
          expenses_snapshot?: NonNullable<Json>
          id?: string
          initial_birds?: number
          other_cost?: number
          purchase_cost?: number
          report_note?: string | null
          sale_lines?: NonNullable<Json>
          sales_snapshot?: NonNullable<Json>
          submitted_at?: string
          submitted_by?: string | null
          survived_birds?: number
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_closures_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: true
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_complaints: {
        Row: {
          acceptance_id: string | null
          admin_response: string | null
          batch_id: string
          created_at: string
          id: string
          message: string
          partner_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acceptance_id?: string | null
          admin_response?: string | null
          batch_id: string
          created_at?: string
          id?: string
          message: string
          partner_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          acceptance_id?: string | null
          admin_response?: string | null
          batch_id?: string
          created_at?: string
          id?: string
          message?: string
          partner_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_complaints_acceptance_id_fkey"
            columns: ["acceptance_id"]
            isOneToOne: false
            referencedRelation: "batch_acceptances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_complaints_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_complaints_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_complaints_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_documents: {
        Row: {
          batch_id: string
          category: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          title: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          category?: string
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          title: string
          uploaded_by: string
        }
        Update: {
          batch_id?: string
          category?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          title?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_documents_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_egg_prices: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          note: string | null
          price_per_crate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          note?: string | null
          price_per_crate: number
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          note?: string | null
          price_per_crate?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_egg_prices_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_egg_production: {
        Row: {
          batch_id: string
          birds_at_record: number | null
          branch_id: string | null
          cracked_pieces: number
          crates: number
          created_at: string
          date: string
          egg_value: number | null
          id: string
          notes: string | null
          pieces: number
          price_per_crate: number | null
          recorded_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          birds_at_record?: number | null
          branch_id?: string | null
          cracked_pieces?: number
          crates?: number
          created_at?: string
          date?: string
          egg_value?: number | null
          id?: string
          notes?: string | null
          pieces?: number
          price_per_crate?: number | null
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string
          birds_at_record?: number | null
          branch_id?: string | null
          cracked_pieces?: number
          crates?: number
          created_at?: string
          date?: string
          egg_value?: number | null
          id?: string
          notes?: string | null
          pieces?: number
          price_per_crate?: number | null
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_egg_production_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_egg_production_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_fcr_records: {
        Row: {
          animal_type: string
          avg_weight_g: number
          batch_id: string
          branch_id: string | null
          created_at: string
          fcr: number | null
          feed_consumed_kg: number
          feed_type_id: string | null
          id: string
          live_count: number | null
          observation: string | null
          record_date: string
          recorded_by: string | null
          sample_size: number
          updated_at: string
          week_number: number | null
          weight_gain_kg: number | null
        }
        ComputedFields: never
        Insert: {
          animal_type: string
          avg_weight_g: number
          batch_id: string
          branch_id?: string | null
          created_at?: string
          fcr?: number | null
          feed_consumed_kg: number
          feed_type_id?: string | null
          id?: string
          live_count?: number | null
          observation?: string | null
          record_date?: string
          recorded_by?: string | null
          sample_size: number
          updated_at?: string
          week_number?: number | null
          weight_gain_kg?: number | null
        }
        Update: {
          animal_type?: string
          avg_weight_g?: number
          batch_id?: string
          branch_id?: string | null
          created_at?: string
          fcr?: number | null
          feed_consumed_kg?: number
          feed_type_id?: string | null
          id?: string
          live_count?: number | null
          observation?: string | null
          record_date?: string
          recorded_by?: string | null
          sample_size?: number
          updated_at?: string
          week_number?: number | null
          weight_gain_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_fcr_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_fcr_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_fcr_records_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_fcr_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_feed_intake: {
        Row: {
          bag_size_kg: number
          batch_id: string
          birds_at_record: number | null
          branch_id: string | null
          created_at: string
          date: string
          feed_cost: number
          id: string
          kg_consumed: number
          notes: string | null
          price_per_bag: number
          recorded_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bag_size_kg?: number
          batch_id: string
          birds_at_record?: number | null
          branch_id?: string | null
          created_at?: string
          date?: string
          feed_cost?: number
          id?: string
          kg_consumed?: number
          notes?: string | null
          price_per_bag?: number
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          bag_size_kg?: number
          batch_id?: string
          birds_at_record?: number | null
          branch_id?: string | null
          created_at?: string
          date?: string
          feed_cost?: number
          id?: string
          kg_consumed?: number
          notes?: string | null
          price_per_bag?: number
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_feed_intake_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_feed_intake_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_feed_intake_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_feed_recipes: {
        Row: {
          assigned_by: string | null
          batch_id: string
          created_at: string
          end_date: string | null
          id: string
          notes: string | null
          recipe_id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          batch_id: string
          created_at?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          recipe_id: string
          start_date?: string
        }
        Update: {
          assigned_by?: string | null
          batch_id?: string
          created_at?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          recipe_id?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_feed_recipes_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_feed_recipes_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "feed_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_projections: {
        Row: {
          batch_id: string
          created_at: string
          expected_avg_weight_kg: number | null
          expected_price_per_bird: number | null
          expected_price_per_kg: number | null
          id: string
          mode: string
          notes: string | null
          updated_at: string
          weeks_to_raise: number | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          expected_avg_weight_kg?: number | null
          expected_price_per_bird?: number | null
          expected_price_per_kg?: number | null
          id?: string
          mode?: string
          notes?: string | null
          updated_at?: string
          weeks_to_raise?: number | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          expected_avg_weight_kg?: number | null
          expected_price_per_bird?: number | null
          expected_price_per_kg?: number | null
          id?: string
          mode?: string
          notes?: string | null
          updated_at?: string
          weeks_to_raise?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_projections_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: true
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_sales: {
        Row: {
          amount_paid: number
          batch_id: string
          buyer: string | null
          created_at: string
          customer_id: string | null
          id: string
          notes: string | null
          payment_status: string
          product_name: string | null
          quantity: number
          recorded_by: string | null
          sale_date: string
          sales_record_id: string | null
          total_amount: number
          unit: string | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          batch_id: string
          buyer?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          payment_status?: string
          product_name?: string | null
          quantity?: number
          recorded_by?: string | null
          sale_date?: string
          sales_record_id?: string | null
          total_amount?: number
          unit?: string | null
          unit_price?: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          batch_id?: string
          buyer?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          payment_status?: string
          product_name?: string | null
          quantity?: number
          recorded_by?: string | null
          sale_date?: string
          sales_record_id?: string | null
          total_amount?: number
          unit?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_sales_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_sales_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_sales_sales_record_id_fkey"
            columns: ["sales_record_id"]
            isOneToOne: false
            referencedRelation: "sales_records"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_water_records: {
        Row: {
          batch_id: string
          birds_at_record: number
          created_at: string
          date: string
          id: string
          litres: number
          notes: string | null
          recorded_by: string
          temperature_c: number | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          birds_at_record: number
          created_at?: string
          date: string
          id?: string
          litres: number
          notes?: string | null
          recorded_by: string
          temperature_c?: number | null
        }
        Update: {
          batch_id?: string
          birds_at_record?: number
          created_at?: string
          date?: string
          id?: string
          litres?: number
          notes?: string | null
          recorded_by?: string
          temperature_c?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_water_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_weight_records: {
        Row: {
          average_weight_g: number
          batch_id: string
          branch_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          sample_size: number
          target_weight_g: number | null
          updated_at: string | null
          weight_date: string
        }
        ComputedFields: never
        Insert: {
          average_weight_g: number
          batch_id: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          sample_size?: number
          target_weight_g?: number | null
          updated_at?: string | null
          weight_date?: string
        }
        Update: {
          average_weight_g?: number
          batch_id?: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          sample_size?: number
          target_weight_g?: number | null
          updated_at?: string | null
          weight_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_weight_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_weight_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      biosecurity_checks: {
        Row: {
          area: string | null
          branch_id: string | null
          check_date: string
          check_type: string
          created_at: string
          id: string
          notes: string | null
          performed_by: string | null
          performed_by_name: string | null
          photo_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          branch_id?: string | null
          check_date?: string
          check_type: string
          created_at?: string
          id?: string
          notes?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          branch_id?: string | null
          check_date?: string
          check_type?: string
          created_at?: string
          id?: string
          notes?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "biosecurity_checks_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          location: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          location?: string | null
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          location?: string | null
          name?: string
        }
        Relationships: []
      }
      breeding_records: {
        Row: {
          branch_id: string | null
          chick_batch_id: string | null
          created_at: string | null
          dam_batch_id: string | null
          eggs_fertile: number | null
          eggs_hatched: number | null
          eggs_set: number
          hatch_date: string | null
          id: string
          lineage_notes: string | null
          sire_batch_id: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          chick_batch_id?: string | null
          created_at?: string | null
          dam_batch_id?: string | null
          eggs_fertile?: number | null
          eggs_hatched?: number | null
          eggs_set?: number
          hatch_date?: string | null
          id?: string
          lineage_notes?: string | null
          sire_batch_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          branch_id?: string | null
          chick_batch_id?: string | null
          created_at?: string | null
          dam_batch_id?: string | null
          eggs_fertile?: number | null
          eggs_hatched?: number | null
          eggs_set?: number
          hatch_date?: string | null
          id?: string
          lineage_notes?: string | null
          sire_batch_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "breeding_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_records_chick_batch_id_fkey"
            columns: ["chick_batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_records_dam_batch_id_fkey"
            columns: ["dam_batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_records_sire_batch_id_fkey"
            columns: ["sire_batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      care_log_templates: {
        Row: {
          branch_id: string | null
          care_type: string
          created_at: string
          created_by: string
          default_cost: number | null
          description: string | null
          dosage: string | null
          duration_days: number | null
          id: string
          name: string
          notes: string | null
          product_name: string | null
          updated_at: string
          withdrawal_days: number | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          care_type: string
          created_at?: string
          created_by: string
          default_cost?: number | null
          description?: string | null
          dosage?: string | null
          duration_days?: number | null
          id?: string
          name: string
          notes?: string | null
          product_name?: string | null
          updated_at?: string
          withdrawal_days?: number | null
        }
        Update: {
          branch_id?: string | null
          care_type?: string
          created_at?: string
          created_by?: string
          default_cost?: number | null
          description?: string | null
          dosage?: string | null
          duration_days?: number | null
          id?: string
          name?: string
          notes?: string | null
          product_name?: string | null
          updated_at?: string
          withdrawal_days?: number | null
        }
        Relationships: []
      }
      cleaning_records: {
        Row: {
          branch_id: string | null
          cleaning_date: string
          completed_at: string
          completed_by: string
          created_at: string
          id: string
          notes: string | null
          photo_url: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          cleaning_date: string
          completed_at?: string
          completed_by: string
          created_at?: string
          id?: string
          notes?: string | null
          photo_url?: string | null
        }
        Update: {
          branch_id?: string | null
          cleaning_date?: string
          completed_at?: string
          completed_by?: string
          created_at?: string
          id?: string
          notes?: string | null
          photo_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaning_schedules: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          interval_days: number
          is_active: boolean
          start_date: string
          tasks: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          interval_days?: number
          is_active?: boolean
          start_date?: string
          tasks?: string[] | null
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          interval_days?: number
          is_active?: boolean
          start_date?: string
          tasks?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_schedules_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_admissions: {
        Row: {
          admission_date: string
          admitted_by: string
          age_weeks: number
          animal_type: string
          batch_id: string | null
          branch_id: string | null
          category: string
          cause_of_death: string | null
          condition: string | null
          created_at: string
          death_date: string | null
          discharge_date: string | null
          discharge_notes: string | null
          id: string
          notes: string | null
          severity: string
          status: string
          symptoms: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_date?: string
          admitted_by: string
          age_weeks?: number
          animal_type: string
          batch_id?: string | null
          branch_id?: string | null
          category: string
          cause_of_death?: string | null
          condition?: string | null
          created_at?: string
          death_date?: string | null
          discharge_date?: string | null
          discharge_notes?: string | null
          id?: string
          notes?: string | null
          severity?: string
          status?: string
          symptoms?: string | null
          updated_at?: string
        }
        Update: {
          admission_date?: string
          admitted_by?: string
          age_weeks?: number
          animal_type?: string
          batch_id?: string | null
          branch_id?: string | null
          category?: string
          cause_of_death?: string | null
          condition?: string | null
          created_at?: string
          death_date?: string | null
          discharge_date?: string | null
          discharge_notes?: string | null
          id?: string
          notes?: string | null
          severity?: string
          status?: string
          symptoms?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_admissions_admitted_by_fkey"
            columns: ["admitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_admissions_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_admissions_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_observations: {
        Row: {
          admission_id: string
          created_at: string
          id: string
          observation: string
          observation_date: string
          observed_by: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          created_at?: string
          id?: string
          observation: string
          observation_date?: string
          observed_by: string
        }
        Update: {
          admission_id?: string
          created_at?: string
          id?: string
          observation?: string
          observation_date?: string
          observed_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_observations_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "clinic_admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_observations_observed_by_fkey"
            columns: ["observed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_treatments: {
        Row: {
          administered_by: string
          admission_id: string
          created_at: string
          dosage: string | null
          id: string
          medication: string | null
          treatment_date: string
          treatment_description: string
        }
        ComputedFields: never
        Insert: {
          administered_by: string
          admission_id: string
          created_at?: string
          dosage?: string | null
          id?: string
          medication?: string | null
          treatment_date?: string
          treatment_description: string
        }
        Update: {
          administered_by?: string
          admission_id?: string
          created_at?: string
          dosage?: string | null
          id?: string
          medication?: string | null
          treatment_date?: string
          treatment_description?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_treatments_administered_by_fkey"
            columns: ["administered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_treatments_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "clinic_admissions"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_orders: {
        Row: {
          branch_id: string | null
          created_at: string
          customer_id: string
          delivery_date: string | null
          id: string
          notes: string | null
          order_items: NonNullable<Json>
          status: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          customer_id: string
          delivery_date?: string | null
          id?: string
          notes?: string | null
          order_items?: NonNullable<Json>
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          customer_id?: string
          delivery_date?: string | null
          id?: string
          notes?: string | null
          order_items?: NonNullable<Json>
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_payment_reminders: {
        Row: {
          customer_id: string
          id: string
          reminder_date: string
          sale_id: string
          sent_at: string | null
          sent_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          customer_id: string
          id?: string
          reminder_date?: string
          sale_id: string
          sent_at?: string | null
          sent_by: string
          status?: string
        }
        Update: {
          customer_id?: string
          id?: string
          reminder_date?: string
          sale_id?: string
          sent_at?: string | null
          sent_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_payment_reminders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_payment_reminders_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales_records"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_purchases: {
        Row: {
          amount_paid: number
          created_at: string
          customer_id: string
          id: string
          purchase_date: string
          sale_id: string | null
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          customer_id: string
          id?: string
          purchase_date?: string
          sale_id?: string | null
          total_amount?: number
        }
        Update: {
          amount_paid?: number
          created_at?: string
          customer_id?: string
          id?: string
          purchase_date?: string
          sale_id?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_purchases_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_purchases_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales_records"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          branch_id: string | null
          created_at: string
          credit_limit: number | null
          customer_type: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          payment_terms_days: number
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          branch_id?: string | null
          created_at?: string
          credit_limit?: number | null
          customer_type?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          payment_terms_days?: number
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          branch_id?: string | null
          created_at?: string
          credit_limit?: number | null
          customer_type?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          payment_terms_days?: number
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_production: {
        Row: {
          batch_id: string | null
          branch_id: string | null
          comment: string | null
          crack_reason: string | null
          crates: number
          created_at: string | null
          date: string
          egg_type: string
          id: string
          pieces: number
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          branch_id?: string | null
          comment?: string | null
          crack_reason?: string | null
          crates?: number
          created_at?: string | null
          date?: string
          egg_type?: string
          id?: string
          pieces?: number
          recorded_by?: string | null
        }
        Update: {
          batch_id?: string | null
          branch_id?: string | null
          comment?: string | null
          crack_reason?: string | null
          crates?: number
          created_at?: string | null
          date?: string
          egg_type?: string
          id?: string
          pieces?: number
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_production_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_production_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_production_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_task_checklists: {
        Row: {
          branch_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          is_completed: boolean
          notes: string | null
          task_date: string
          task_name: string
          task_period: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          notes?: string | null
          task_date?: string
          task_name: string
          task_period?: string
          worker_id: string
        }
        Update: {
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          notes?: string | null
          task_date?: string
          task_name?: string
          task_period?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_task_checklists_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_task_checklists_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      egg_grading_records: {
        Row: {
          batch_id: string | null
          branch_id: string | null
          cracked_count: number
          created_at: string
          date: string
          extra_large_count: number
          id: string
          large_count: number
          medium_count: number
          notes: string | null
          recorded_by: string
          small_count: number
          total_eggs: number
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          branch_id?: string | null
          cracked_count?: number
          created_at?: string
          date?: string
          extra_large_count?: number
          id?: string
          large_count?: number
          medium_count?: number
          notes?: string | null
          recorded_by: string
          small_count?: number
          total_eggs?: number
        }
        Update: {
          batch_id?: string | null
          branch_id?: string | null
          cracked_count?: number
          created_at?: string
          date?: string
          extra_large_count?: number
          id?: string
          large_count?: number
          medium_count?: number
          notes?: string | null
          recorded_by?: string
          small_count?: number
          total_eggs?: number
        }
        Relationships: [
          {
            foreignKeyName: "egg_grading_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "egg_grading_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          location: string | null
          name: string
          notes: string | null
          purchase_cost: number | null
          purchase_date: string | null
          serial_number: string | null
          status: string
          type: string | null
          updated_at: string
          warranty_end: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          purchase_cost?: number | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string
          type?: string | null
          updated_at?: string
          warranty_end?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          purchase_cost?: number | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string
          type?: string | null
          updated_at?: string
          warranty_end?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_manager_hidden_batches: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          manager_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          manager_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          manager_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_manager_hidden_batches_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_manager_hidden_batches_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "farm_managers"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      farm_manager_report_reminders: {
        Row: {
          admin_notified_at: string | null
          auto_paused_at: string | null
          manager_id: string
          prep_reminder_sent_at: string | null
          reminder_sent_at: string | null
          report_month: string
        }
        ComputedFields: never
        Insert: {
          admin_notified_at?: string | null
          auto_paused_at?: string | null
          manager_id: string
          prep_reminder_sent_at?: string | null
          reminder_sent_at?: string | null
          report_month: string
        }
        Update: {
          admin_notified_at?: string | null
          auto_paused_at?: string | null
          manager_id?: string
          prep_reminder_sent_at?: string | null
          reminder_sent_at?: string | null
          report_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_manager_report_reminders_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "farm_managers"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      farm_manager_reports: {
        Row: {
          additional_notes: string
          crates_produced: number | null
          created_at: string
          expected_profit: number | null
          expense_breakdown: Json | null
          id: string
          image_paths: string[]
          manager_id: string
          observations: string
          pdf_emailed_at: string | null
          pdf_path: string | null
          period_days: number | null
          report_month: string
          sales_breakdown: Json | null
          submitted_at: string
          summary: string
          total_expenses: number | null
          total_sales: number | null
          updated_at: string
          voice_note_duration_seconds: number | null
          voice_note_path: string | null
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string
          crates_produced?: number | null
          created_at?: string
          expected_profit?: number | null
          expense_breakdown?: Json | null
          id?: string
          image_paths?: string[]
          manager_id: string
          observations?: string
          pdf_emailed_at?: string | null
          pdf_path?: string | null
          period_days?: number | null
          report_month: string
          sales_breakdown?: Json | null
          submitted_at?: string
          summary?: string
          total_expenses?: number | null
          total_sales?: number | null
          updated_at?: string
          voice_note_duration_seconds?: number | null
          voice_note_path?: string | null
        }
        Update: {
          additional_notes?: string
          crates_produced?: number | null
          created_at?: string
          expected_profit?: number | null
          expense_breakdown?: Json | null
          id?: string
          image_paths?: string[]
          manager_id?: string
          observations?: string
          pdf_emailed_at?: string | null
          pdf_path?: string | null
          period_days?: number | null
          report_month?: string
          sales_breakdown?: Json | null
          submitted_at?: string
          summary?: string
          total_expenses?: number | null
          total_sales?: number | null
          updated_at?: string
          voice_note_duration_seconds?: number | null
          voice_note_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_manager_reports_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "farm_managers"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      farm_managers: {
        Row: {
          active: boolean
          auto_paused_for_month: string | null
          created_by: string | null
          onboarded_at: string
          pause_reason: string | null
          paused_at: string | null
          phone: string | null
          preferences: string
          profile_id: string
          resumed_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_paused_for_month?: string | null
          created_by?: string | null
          onboarded_at?: string
          pause_reason?: string | null
          paused_at?: string | null
          phone?: string | null
          preferences?: string
          profile_id: string
          resumed_at?: string | null
        }
        Update: {
          active?: boolean
          auto_paused_for_month?: string | null
          created_by?: string | null
          onboarded_at?: string
          pause_reason?: string | null
          paused_at?: string | null
          phone?: string | null
          preferences?: string
          profile_id?: string
          resumed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_managers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_tasks: {
        Row: {
          assigned_by: string | null
          assigned_to: string | null
          branch_id: string | null
          category: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          notes: string | null
          priority: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          assigned_to?: string | null
          branch_id?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string | null
          assigned_to?: string | null
          branch_id?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_tasks_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_consumption: {
        Row: {
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          date: string
          feed_type_id: string
          id: string
          livestock_category_id: string
          quantity_used: number
          recorded_by: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          date?: string
          feed_type_id: string
          id?: string
          livestock_category_id: string
          quantity_used: number
          recorded_by?: string | null
          unit: string
        }
        Update: {
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          date?: string
          feed_type_id?: string
          id?: string
          livestock_category_id?: string
          quantity_used?: number
          recorded_by?: string | null
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_consumption_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_consumption_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_consumption_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_consumption_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_consumption_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_inventory: {
        Row: {
          branch_id: string | null
          expiry_date: string | null
          feed_type_id: string
          id: string
          quantity_in_stock: number
          unit: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          expiry_date?: string | null
          feed_type_id: string
          id?: string
          quantity_in_stock?: number
          unit: string
          updated_at?: string | null
        }
        Update: {
          branch_id?: string | null
          expiry_date?: string | null
          feed_type_id?: string
          id?: string
          quantity_in_stock?: number
          unit?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_inventory_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_inventory_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_purchases: {
        Row: {
          branch_id: string | null
          created_at: string
          date: string
          expiry_date: string | null
          feed_type_id: string
          id: string
          notes: string | null
          price_per_unit: number
          purchased_by: string
          quantity: number
          supplier_id: string | null
          total_cost: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          date?: string
          expiry_date?: string | null
          feed_type_id: string
          id?: string
          notes?: string | null
          price_per_unit: number
          purchased_by: string
          quantity: number
          supplier_id?: string | null
          total_cost: number
          unit: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          date?: string
          expiry_date?: string | null
          feed_type_id?: string
          id?: string
          notes?: string | null
          price_per_unit?: number
          purchased_by?: string
          quantity?: number
          supplier_id?: string | null
          total_cost?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_purchases_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_purchases_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_purchases_purchased_by_fkey"
            columns: ["purchased_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_recipe_ingredients: {
        Row: {
          cost_per_kg: number
          created_at: string
          id: string
          ingredient_name: string
          quantity_kg: number
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          cost_per_kg?: number
          created_at?: string
          id?: string
          ingredient_name: string
          quantity_kg?: number
          recipe_id: string
        }
        Update: {
          cost_per_kg?: number
          created_at?: string
          id?: string
          ingredient_name?: string
          quantity_kg?: number
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "feed_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_recipes: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          stage: string | null
          target_species: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          stage?: string | null
          target_species?: string | null
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          stage?: string | null
          target_species?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_recipes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_types: {
        Row: {
          branch_id: string | null
          created_at: string | null
          feed_name: string
          id: string
          price_per_unit: number
          unit_type: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          feed_name: string
          id?: string
          price_per_unit?: number
          unit_type: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          feed_name?: string
          id?: string
          price_per_unit?: number
          unit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_types_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      imbalance_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          branch_id: string | null
          created_at: string
          discrepancy_crates: number
          discrepancy_pieces: number
          id: string
          reconciliation_id: string
          threshold_exceeded: boolean
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          branch_id?: string | null
          created_at?: string
          discrepancy_crates?: number
          discrepancy_pieces?: number
          id?: string
          reconciliation_id: string
          threshold_exceeded?: boolean
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          branch_id?: string | null
          created_at?: string
          discrepancy_crates?: number
          discrepancy_pieces?: number
          id?: string
          reconciliation_id?: string
          threshold_exceeded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "imbalance_alerts_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imbalance_alerts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imbalance_alerts_reconciliation_id_fkey"
            columns: ["reconciliation_id"]
            isOneToOne: false
            referencedRelation: "stock_reconciliations"
            referencedColumns: ["id"]
          },
        ]
      }
      incubation_records: {
        Row: {
          branch_id: string | null
          breeding_record_id: string | null
          candling_date: string | null
          created_at: string | null
          dead_in_shell: number | null
          eggs_set: number
          fertile_count: number | null
          hatch_date: string | null
          hatched_count: number | null
          id: string
          incubator_id: string | null
          infertile_count: number | null
          notes: string | null
          set_date: string
          transfer_batch_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          breeding_record_id?: string | null
          candling_date?: string | null
          created_at?: string | null
          dead_in_shell?: number | null
          eggs_set?: number
          fertile_count?: number | null
          hatch_date?: string | null
          hatched_count?: number | null
          id?: string
          incubator_id?: string | null
          infertile_count?: number | null
          notes?: string | null
          set_date?: string
          transfer_batch_id?: string | null
          updated_at?: string | null
        }
        Update: {
          branch_id?: string | null
          breeding_record_id?: string | null
          candling_date?: string | null
          created_at?: string | null
          dead_in_shell?: number | null
          eggs_set?: number
          fertile_count?: number | null
          hatch_date?: string | null
          hatched_count?: number | null
          id?: string
          incubator_id?: string | null
          infertile_count?: number | null
          notes?: string | null
          set_date?: string
          transfer_batch_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incubation_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_records_breeding_record_id_fkey"
            columns: ["breeding_record_id"]
            isOneToOne: false
            referencedRelation: "breeding_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubation_records_transfer_batch_id_fkey"
            columns: ["transfer_batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_batches: {
        Row: {
          admin_contribution: number
          age_weeks: number | null
          availability_confirmed_at: string | null
          availability_confirmed_by: string | null
          availability_status: string
          batch_name: string | null
          bird_count_confirmed_at: string | null
          bird_count_confirmed_by: string | null
          branch_id: string | null
          budget: number
          cost_per_unit: number | null
          created_at: string
          current_quantity: number
          date_acquired: string
          expected_arrival_date: string | null
          expected_cost_per_unit: number | null
          expected_source: string | null
          has_started_laying: boolean
          id: string
          is_active: boolean
          last_overdue_notified_at: string | null
          laying_start_date: string | null
          livestock_category_id: string | null
          notes: string | null
          production_closed_at: string | null
          production_closed_by: string | null
          quantity: number
          registered_by: string
          source: string | null
          species: string
          species_type: string | null
          stage: string | null
          total_cost: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_contribution?: number
          age_weeks?: number | null
          availability_confirmed_at?: string | null
          availability_confirmed_by?: string | null
          availability_status?: string
          batch_name?: string | null
          bird_count_confirmed_at?: string | null
          bird_count_confirmed_by?: string | null
          branch_id?: string | null
          budget?: number
          cost_per_unit?: number | null
          created_at?: string
          current_quantity?: number
          date_acquired?: string
          expected_arrival_date?: string | null
          expected_cost_per_unit?: number | null
          expected_source?: string | null
          has_started_laying?: boolean
          id?: string
          is_active?: boolean
          last_overdue_notified_at?: string | null
          laying_start_date?: string | null
          livestock_category_id?: string | null
          notes?: string | null
          production_closed_at?: string | null
          production_closed_by?: string | null
          quantity?: number
          registered_by: string
          source?: string | null
          species: string
          species_type?: string | null
          stage?: string | null
          total_cost?: number | null
          updated_at?: string
        }
        Update: {
          admin_contribution?: number
          age_weeks?: number | null
          availability_confirmed_at?: string | null
          availability_confirmed_by?: string | null
          availability_status?: string
          batch_name?: string | null
          bird_count_confirmed_at?: string | null
          bird_count_confirmed_by?: string | null
          branch_id?: string | null
          budget?: number
          cost_per_unit?: number | null
          created_at?: string
          current_quantity?: number
          date_acquired?: string
          expected_arrival_date?: string | null
          expected_cost_per_unit?: number | null
          expected_source?: string | null
          has_started_laying?: boolean
          id?: string
          is_active?: boolean
          last_overdue_notified_at?: string | null
          laying_start_date?: string | null
          livestock_category_id?: string | null
          notes?: string | null
          production_closed_at?: string | null
          production_closed_by?: string | null
          quantity?: number
          registered_by?: string
          source?: string | null
          species?: string
          species_type?: string | null
          stage?: string | null
          total_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "livestock_batches_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livestock_batches_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livestock_batches_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_care_logs: {
        Row: {
          administered_by: string | null
          batch_id: string
          branch_id: string | null
          care_date: string
          care_type: string
          cost: number | null
          course_day_number: number | null
          course_end_date: string | null
          course_id: string | null
          course_start_date: string | null
          course_total_days: number | null
          created_at: string
          description: string
          dosage: string | null
          id: string
          notes: string | null
          product_name: string | null
          quantity_affected: number | null
          withdrawal_days: number | null
          withdrawal_end_date: string | null
        }
        ComputedFields: never
        Insert: {
          administered_by?: string | null
          batch_id: string
          branch_id?: string | null
          care_date?: string
          care_type: string
          cost?: number | null
          course_day_number?: number | null
          course_end_date?: string | null
          course_id?: string | null
          course_start_date?: string | null
          course_total_days?: number | null
          created_at?: string
          description: string
          dosage?: string | null
          id?: string
          notes?: string | null
          product_name?: string | null
          quantity_affected?: number | null
          withdrawal_days?: number | null
          withdrawal_end_date?: string | null
        }
        Update: {
          administered_by?: string | null
          batch_id?: string
          branch_id?: string | null
          care_date?: string
          care_type?: string
          cost?: number | null
          course_day_number?: number | null
          course_end_date?: string | null
          course_id?: string | null
          course_start_date?: string | null
          course_total_days?: number | null
          created_at?: string
          description?: string
          dosage?: string | null
          id?: string
          notes?: string | null
          product_name?: string | null
          quantity_affected?: number | null
          withdrawal_days?: number | null
          withdrawal_end_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "livestock_care_logs_administered_by_fkey"
            columns: ["administered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livestock_care_logs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livestock_care_logs_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_care_templates: {
        Row: {
          care_type: string
          created_at: string
          description: string
          dosage: string | null
          id: string
          is_critical: boolean
          product_name: string | null
          sort_order: number
          species: string
          species_type: string | null
          stage: string | null
          title: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          care_type: string
          created_at?: string
          description: string
          dosage?: string | null
          id?: string
          is_critical?: boolean
          product_name?: string | null
          sort_order?: number
          species: string
          species_type?: string | null
          stage?: string | null
          title: string
          week_number: number
        }
        Update: {
          care_type?: string
          created_at?: string
          description?: string
          dosage?: string | null
          id?: string
          is_critical?: boolean
          product_name?: string | null
          sort_order?: number
          species?: string
          species_type?: string | null
          stage?: string | null
          title?: string
          week_number?: number
        }
        Relationships: []
      }
      livestock_categories: {
        Row: {
          branch_id: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "livestock_categories_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      livestock_census: {
        Row: {
          branch_id: string | null
          created_at: string | null
          id: string
          livestock_category_id: string
          total_count: number
          updated_at: string | null
          updated_count: number
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          livestock_category_id: string
          total_count?: number
          updated_at?: string | null
          updated_count?: number
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          livestock_category_id?: string
          total_count?: number
          updated_at?: string | null
          updated_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "livestock_census_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livestock_census_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      low_stock_alerts: {
        Row: {
          branch_id: string | null
          created_at: string
          feed_type_id: string
          id: string
          is_active: boolean
          last_alert_sent: string | null
          threshold_quantity: number
          threshold_unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          feed_type_id: string
          id?: string
          is_active?: boolean
          last_alert_sent?: string | null
          threshold_quantity?: number
          threshold_unit?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          feed_type_id?: string
          id?: string
          is_active?: boolean
          last_alert_sent?: string | null
          threshold_quantity?: number
          threshold_unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "low_stock_alerts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "low_stock_alerts_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_accounts: {
        Row: {
          broken_at: string | null
          count_before_break: number | null
          created_at: string
          current_count: number
          customer_id: string
          cycle_number: number
          id: string
          last_purchase_at: string | null
          last_purchase_date: string | null
          last_warning_sent_for_date: string | null
          qr_token: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          broken_at?: string | null
          count_before_break?: number | null
          created_at?: string
          current_count?: number
          customer_id: string
          cycle_number?: number
          id?: string
          last_purchase_at?: string | null
          last_purchase_date?: string | null
          last_warning_sent_for_date?: string | null
          qr_token?: string
          status?: string
          updated_at?: string
        }
        Update: {
          broken_at?: string | null
          count_before_break?: number | null
          created_at?: string
          current_count?: number
          customer_id?: string
          cycle_number?: number
          id?: string
          last_purchase_at?: string | null
          last_purchase_date?: string | null
          last_warning_sent_for_date?: string | null
          qr_token?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_accounts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_audit_logs: {
        Row: {
          account_id: string | null
          action: string
          actor_id: string | null
          created_at: string
          customer_id: string | null
          details: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          action: string
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          details?: NonNullable<Json>
          id?: string
        }
        Update: {
          account_id?: string | null
          action?: string
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          details?: NonNullable<Json>
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_audit_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "loyalty_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_audit_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_auth_rate_limits: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      loyalty_rewards: {
        Row: {
          account_id: string
          customer_id: string
          cycle_number: number
          delivered_at: string | null
          delivered_by: string | null
          id: string
          reward_name: string
          status: string
          target_count: number
          tier_id: string
          unlocked_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          customer_id: string
          cycle_number: number
          delivered_at?: string | null
          delivered_by?: string | null
          id?: string
          reward_name: string
          status?: string
          target_count: number
          tier_id: string
          unlocked_at?: string
        }
        Update: {
          account_id?: string
          customer_id?: string
          cycle_number?: number
          delivered_at?: string | null
          delivered_by?: string | null
          id?: string
          reward_name?: string
          status?: string
          target_count?: number
          tier_id?: string
          unlocked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_rewards_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "loyalty_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_rewards_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_rewards_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "loyalty_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_settings: {
        Row: {
          id: string
          is_active: boolean
          max_gap_days: number
          max_stamps_per_day: number
          singleton: boolean
          updated_at: string
          updated_by: string | null
          warning_days_before: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          max_gap_days?: number
          max_stamps_per_day?: number
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          warning_days_before?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          max_gap_days?: number
          max_stamps_per_day?: number
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          warning_days_before?: number
        }
        Relationships: []
      }
      loyalty_staff_permissions: {
        Row: {
          can_record_sales: boolean
          can_redeem_rewards: boolean
          granted_by: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_record_sales?: boolean
          can_redeem_rewards?: boolean
          granted_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          can_record_sales?: boolean
          can_redeem_rewards?: boolean
          granted_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_staff_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_stamps: {
        Row: {
          account_id: string
          created_at: string
          customer_id: string
          cycle_number: number
          id: string
          product_name: string
          quantity: number
          recorded_by: string | null
          sale_date: string
          sale_id: string | null
          slot_number: number
          total_amount: number
          unit: string
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          customer_id: string
          cycle_number: number
          id?: string
          product_name: string
          quantity: number
          recorded_by?: string | null
          sale_date: string
          sale_id?: string | null
          slot_number: number
          total_amount: number
          unit: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string
          customer_id?: string
          cycle_number?: number
          id?: string
          product_name?: string
          quantity?: number
          recorded_by?: string | null
          sale_date?: string
          sale_id?: string | null
          slot_number?: number
          total_amount?: number
          unit?: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_stamps_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "loyalty_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: true
            referencedRelation: "sales_records"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_tiers: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          reward_description: string | null
          reward_name: string
          target_count: number
          tier_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          reward_description?: string | null
          reward_name: string
          target_count: number
          tier_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          reward_description?: string | null
          reward_name?: string
          target_count?: number
          tier_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      maintenance_logs: {
        Row: {
          branch_id: string | null
          cost: number | null
          created_at: string
          created_by: string | null
          description: string | null
          equipment_id: string
          id: string
          next_due_date: string | null
          performed_by: string | null
          service_date: string
          service_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          equipment_id: string
          id?: string
          next_due_date?: string | null
          performed_by?: string | null
          service_date?: string
          service_type: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          cost?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          equipment_id?: string
          id?: string
          next_due_date?: string | null
          performed_by?: string | null
          service_date?: string
          service_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_logs_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_logs_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      manager_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          image_paths: string[]
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          image_paths?: string[]
          owner_id: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_paths?: string[]
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manager_notes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_orders: {
        Row: {
          access_token: string
          admin_note: string
          amount_charged: number | null
          created_at: string
          customer_name: string
          delivery_address: string
          delivery_fee: number
          email: string
          id: string
          items: NonNullable<Json>
          order_number: string
          paid_at: string | null
          payment_mode: string
          payment_status: string
          phone: string
          provider_fee: number | null
          provider_reference: string | null
          status: string
          stock_settled: boolean
          subtotal: number
          total: number
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          admin_note?: string
          amount_charged?: number | null
          created_at?: string
          customer_name: string
          delivery_address: string
          delivery_fee: number
          email: string
          id?: string
          items: NonNullable<Json>
          order_number?: string
          paid_at?: string | null
          payment_mode?: string
          payment_status?: string
          phone: string
          provider_fee?: number | null
          provider_reference?: string | null
          status?: string
          stock_settled?: boolean
          subtotal: number
          total: number
        }
        Update: {
          access_token?: string
          admin_note?: string
          amount_charged?: number | null
          created_at?: string
          customer_name?: string
          delivery_address?: string
          delivery_fee?: number
          email?: string
          id?: string
          items?: NonNullable<Json>
          order_number?: string
          paid_at?: string | null
          payment_mode?: string
          payment_status?: string
          phone?: string
          provider_fee?: number | null
          provider_reference?: string | null
          status?: string
          stock_settled?: boolean
          subtotal?: number
          total?: number
        }
        Relationships: []
      }
      market_products: {
        Row: {
          active: boolean
          allow_pod: boolean
          category: string
          created_at: string
          description: string
          id: string
          image_path: string | null
          image_paths: string[]
          name: string
          pod_min_quantity: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allow_pod?: boolean
          category: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          image_paths?: string[]
          name: string
          pod_min_quantity?: number
        }
        Update: {
          active?: boolean
          allow_pod?: boolean
          category?: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          image_paths?: string[]
          name?: string
          pod_min_quantity?: number
        }
        Relationships: []
      }
      market_settings: {
        Row: {
          delivery_fee: number
          delivery_note: string
          id: number
          pod_enabled: boolean
          pod_max_total: number | null
          pod_min_total: number | null
          pod_note: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          delivery_fee?: number
          delivery_note?: string
          id?: number
          pod_enabled?: boolean
          pod_max_total?: number | null
          pod_min_total?: number | null
          pod_note?: string
          updated_at?: string
        }
        Update: {
          delivery_fee?: number
          delivery_note?: string
          id?: number
          pod_enabled?: boolean
          pod_max_total?: number | null
          pod_min_total?: number | null
          pod_note?: string
          updated_at?: string
        }
        Relationships: []
      }
      market_variants: {
        Row: {
          active: boolean
          id: string
          name: string
          price: number
          product_id: string
          stock: number
          unit: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          name: string
          price: number
          product_id: string
          stock?: number
          unit: string
          weight_kg?: number | null
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          price?: number
          product_id?: string
          stock?: number
          unit?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "market_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "market_products"
            referencedColumns: ["id"]
          },
        ]
      }
      medicine_movements: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          medicine_id: string
          movement_date: string
          movement_type: string
          notes: string | null
          quantity: number
          recorded_by: string
          reference_id: string | null
          total_cost: number | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          medicine_id: string
          movement_date?: string
          movement_type: string
          notes?: string | null
          quantity: number
          recorded_by: string
          reference_id?: string | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          medicine_id?: string
          movement_date?: string
          movement_type?: string
          notes?: string | null
          quantity?: number
          recorded_by?: string
          reference_id?: string | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "medicine_movements_medicine_id_fkey"
            columns: ["medicine_id"]
            isOneToOne: false
            referencedRelation: "medicines"
            referencedColumns: ["id"]
          },
        ]
      }
      medicines: {
        Row: {
          branch_id: string | null
          category: string
          created_at: string
          current_stock: number
          expiry_date: string | null
          id: string
          name: string
          notes: string | null
          reorder_point: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          category?: string
          created_at?: string
          current_stock?: number
          expiry_date?: string | null
          id?: string
          name: string
          notes?: string | null
          reorder_point?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          category?: string
          created_at?: string
          current_stock?: number
          expiry_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          reorder_point?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      miscellaneous_expenses: {
        Row: {
          amount: number
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          created_by: string | null
          date: string
          description: string | null
          expense_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date?: string
          description?: string | null
          expense_type: string
          id?: string
        }
        Update: {
          amount?: number
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date?: string
          description?: string | null
          expense_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "miscellaneous_expenses_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miscellaneous_expenses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miscellaneous_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mortality_records: {
        Row: {
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          date: string
          id: string
          livestock_category_id: string
          observation_notes: string | null
          photo_hashes: string[]
          photo_url: string | null
          photo_urls: string[]
          quantity_dead: number
          reason: string | null
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          livestock_category_id: string
          observation_notes?: string | null
          photo_hashes?: string[]
          photo_url?: string | null
          photo_urls?: string[]
          quantity_dead: number
          reason?: string | null
          recorded_by?: string | null
        }
        Update: {
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          livestock_category_id?: string
          observation_notes?: string | null
          photo_hashes?: string[]
          photo_url?: string | null
          photo_urls?: string[]
          quantity_dead?: number
          reason?: string | null
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mortality_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mortality_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mortality_records_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mortality_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_bank_details: {
        Row: {
          account_name: string
          account_number: string
          address: string
          bank_name: string
          created_at: string
          full_name: string
          id: string
          phone: string
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          address: string
          bank_name: string
          created_at?: string
          full_name: string
          id?: string
          phone: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          account_name?: string
          account_number?: string
          address?: string
          bank_name?: string
          created_at?: string
          full_name?: string
          id?: string
          phone?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_bank_details_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_batches: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          investment_amount: number
          notes: string | null
          partner_contribution: number
          partner_id: string
          profit_share_percentage: number
          share_percentage: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          investment_amount?: number
          notes?: string | null
          partner_contribution?: number
          partner_id: string
          profit_share_percentage?: number
          share_percentage?: number
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          investment_amount?: number
          notes?: string | null
          partner_contribution?: number
          partner_id?: string
          profit_share_percentage?: number
          share_percentage?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_batches_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_batches_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_payouts: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          paid_at: string | null
          partner_batch_id: string
          scheduled_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          partner_batch_id: string
          scheduled_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          partner_batch_id?: string
          scheduled_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_payouts_partner_batch_id_fkey"
            columns: ["partner_batch_id"]
            isOneToOne: false
            referencedRelation: "partner_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          phone: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partners_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partners_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_rate_limits: {
        Row: {
          action: string
          created_at: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          action?: string
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          failed_attempts: number
          id: string
          otp_code: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at: string
          failed_attempts?: number
          id?: string
          otp_code: string
          used?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          failed_attempts?: number
          id?: string
          otp_code?: string
          used?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          branch_id: string | null
          created_at: string | null
          email: string | null
          id: string
          is_suspended: boolean
          name: string
          phone: string | null
          profile_photo: string | null
          role: Database["public"]["Enums"]["app_role"]
          suspended_at: string | null
          suspended_by: string | null
          suspended_reason: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          is_suspended?: boolean
          name: string
          phone?: string | null
          profile_photo?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          suspended_at?: string | null
          suspended_by?: string | null
          suspended_reason?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_suspended?: boolean
          name?: string
          phone?: string | null
          profile_photo?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          suspended_at?: string | null
          suspended_by?: string | null
          suspended_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_suspended_by_fkey"
            columns: ["suspended_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profit_monitors: {
        Row: {
          bags_per_day: number
          baseline_crates: number
          baseline_pieces: number
          batch_id: string | null
          bird_count: number
          branch_id: string | null
          created_at: string
          created_by: string
          end_date: string
          fallback_price_per_crate: number
          fallback_price_per_piece: number
          id: string
          is_active: boolean
          livestock_category_id: string | null
          name: string
          notes: string | null
          price_per_bag: number
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bags_per_day?: number
          baseline_crates?: number
          baseline_pieces?: number
          batch_id?: string | null
          bird_count?: number
          branch_id?: string | null
          created_at?: string
          created_by: string
          end_date: string
          fallback_price_per_crate?: number
          fallback_price_per_piece?: number
          id?: string
          is_active?: boolean
          livestock_category_id?: string | null
          name: string
          notes?: string | null
          price_per_bag?: number
          start_date?: string
          updated_at?: string
        }
        Update: {
          bags_per_day?: number
          baseline_crates?: number
          baseline_pieces?: number
          batch_id?: string | null
          bird_count?: number
          branch_id?: string | null
          created_at?: string
          created_by?: string
          end_date?: string
          fallback_price_per_crate?: number
          fallback_price_per_piece?: number
          id?: string
          is_active?: boolean
          livestock_category_id?: string | null
          name?: string
          notes?: string | null
          price_per_bag?: number
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_order_items: {
        Row: {
          created_at: string
          id: string
          item_name: string
          item_ref_id: string | null
          item_type: string
          line_total: number
          po_id: string
          quantity: number
          received_quantity: number
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_name: string
          item_ref_id?: string | null
          item_type: string
          line_total?: number
          po_id: string
          quantity: number
          received_quantity?: number
          unit?: string
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          item_name?: string
          item_ref_id?: string | null
          item_type?: string
          line_total?: number
          po_id?: string
          quantity?: number
          received_quantity?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string
          expected_delivery: string | null
          id: string
          notes: string | null
          order_date: string
          po_number: string
          received_date: string | null
          status: string
          supplier_name: string
          supplier_phone: string | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by: string
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          po_number?: string
          received_date?: string | null
          status?: string
          supplier_name: string
          supplier_phone?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          po_number?: string
          received_date?: string | null
          status?: string
          supplier_name?: string
          supplier_phone?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      salary_advances: {
        Row: {
          advance_date: string
          amount: number
          created_at: string
          description: string | null
          id: string
          month: number
          recorded_by: string
          worker_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          advance_date?: string
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          month: number
          recorded_by: string
          worker_id: string
          year: number
        }
        Update: {
          advance_date?: string
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          month?: number
          recorded_by?: string
          worker_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "salary_advances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_advances_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_payments: {
        Row: {
          created_at: string
          gross_salary: number
          id: string
          month: number
          net_paid: number
          notes: string | null
          paid_by: string
          payment_date: string
          payment_method: string | null
          total_advances: number
          worker_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gross_salary?: number
          id?: string
          month: number
          net_paid?: number
          notes?: string | null
          paid_by: string
          payment_date?: string
          payment_method?: string | null
          total_advances?: number
          worker_id: string
          year: number
        }
        Update: {
          created_at?: string
          gross_salary?: number
          id?: string
          month?: number
          net_paid?: number
          notes?: string | null
          paid_by?: string
          payment_date?: string
          payment_method?: string | null
          total_advances?: number
          worker_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "salary_payments_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_payments_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_records: {
        Row: {
          amount_paid: number
          batch_id: string | null
          branch_id: string | null
          buyer_name: string | null
          created_at: string | null
          customer_id: string | null
          date: string
          delivery_status: string
          id: string
          payment_status: string
          price_per_unit: number
          product_name: string
          product_type: string
          quantity: number
          recorded_by: string | null
          total_amount: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          batch_id?: string | null
          branch_id?: string | null
          buyer_name?: string | null
          created_at?: string | null
          customer_id?: string | null
          date?: string
          delivery_status?: string
          id?: string
          payment_status?: string
          price_per_unit: number
          product_name: string
          product_type: string
          quantity: number
          recorded_by?: string | null
          total_amount: number
          unit: string
        }
        Update: {
          amount_paid?: number
          batch_id?: string | null
          branch_id?: string | null
          buyer_name?: string | null
          created_at?: string | null
          customer_id?: string | null
          date?: string
          delivery_status?: string
          id?: string
          payment_status?: string
          price_per_unit?: number
          product_name?: string
          product_type?: string
          quantity?: number
          recorded_by?: string | null
          total_amount?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_records_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_adjustments: {
        Row: {
          adjustment_type: string
          branch_id: string | null
          crates: number
          created_at: string
          description: string | null
          id: string
          pieces: number
          reconciliation_id: string
          recorded_by: string
        }
        ComputedFields: never
        Insert: {
          adjustment_type: string
          branch_id?: string | null
          crates?: number
          created_at?: string
          description?: string | null
          id?: string
          pieces?: number
          reconciliation_id: string
          recorded_by: string
        }
        Update: {
          adjustment_type?: string
          branch_id?: string | null
          crates?: number
          created_at?: string
          description?: string | null
          id?: string
          pieces?: number
          reconciliation_id?: string
          recorded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_adjustments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_adjustments_reconciliation_id_fkey"
            columns: ["reconciliation_id"]
            isOneToOne: false
            referencedRelation: "stock_reconciliations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_adjustments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_baselines: {
        Row: {
          animal_count: number
          baseline_at: string
          batch_id: string | null
          branch_id: string | null
          crates: number
          created_at: string
          created_by: string
          id: string
          item_type: string
          notes: string | null
          pieces: number
        }
        ComputedFields: never
        Insert: {
          animal_count?: number
          baseline_at?: string
          batch_id?: string | null
          branch_id?: string | null
          crates?: number
          created_at?: string
          created_by: string
          id?: string
          item_type: string
          notes?: string | null
          pieces?: number
        }
        Update: {
          animal_count?: number
          baseline_at?: string
          batch_id?: string | null
          branch_id?: string | null
          crates?: number
          created_at?: string
          created_by?: string
          id?: string
          item_type?: string
          notes?: string | null
          pieces?: number
        }
        Relationships: []
      }
      stock_drift_checks: {
        Row: {
          branch_id: string | null
          branch_name: string | null
          created_at: string
          details: Json | null
          drift_pieces: number
          expected_pieces: number
          flagged: boolean
          id: string
          item_type: string
          run_at: string
          threshold_pieces: number
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          branch_name?: string | null
          created_at?: string
          details?: Json | null
          drift_pieces?: number
          expected_pieces?: number
          flagged?: boolean
          id?: string
          item_type?: string
          run_at?: string
          threshold_pieces?: number
        }
        Update: {
          branch_id?: string | null
          branch_name?: string | null
          created_at?: string
          details?: Json | null
          drift_pieces?: number
          expected_pieces?: number
          flagged?: boolean
          id?: string
          item_type?: string
          run_at?: string
          threshold_pieces?: number
        }
        Relationships: []
      }
      stock_reconciliations: {
        Row: {
          adjustment_crates: number
          adjustment_pieces: number
          balanced_at: string | null
          balanced_by: string | null
          branch_id: string | null
          closing_stock_crates: number
          closing_stock_pieces: number
          created_at: string
          expected_closing_crates: number
          expected_closing_pieces: number
          id: string
          imbalance_detected: boolean
          imbalance_notification_sent: string | null
          is_balanced: boolean
          notes: string | null
          opening_stock_crates: number
          opening_stock_pieces: number
          period_end: string
          period_start: string
          period_type: string
          status: string
          total_production_crates: number
          total_production_pieces: number
          total_sales_crates: number
          total_sales_pieces: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjustment_crates?: number
          adjustment_pieces?: number
          balanced_at?: string | null
          balanced_by?: string | null
          branch_id?: string | null
          closing_stock_crates?: number
          closing_stock_pieces?: number
          created_at?: string
          expected_closing_crates?: number
          expected_closing_pieces?: number
          id?: string
          imbalance_detected?: boolean
          imbalance_notification_sent?: string | null
          is_balanced?: boolean
          notes?: string | null
          opening_stock_crates?: number
          opening_stock_pieces?: number
          period_end: string
          period_start: string
          period_type: string
          status?: string
          total_production_crates?: number
          total_production_pieces?: number
          total_sales_crates?: number
          total_sales_pieces?: number
          updated_at?: string
        }
        Update: {
          adjustment_crates?: number
          adjustment_pieces?: number
          balanced_at?: string | null
          balanced_by?: string | null
          branch_id?: string | null
          closing_stock_crates?: number
          closing_stock_pieces?: number
          created_at?: string
          expected_closing_crates?: number
          expected_closing_pieces?: number
          id?: string
          imbalance_detected?: boolean
          imbalance_notification_sent?: string | null
          is_balanced?: boolean
          notes?: string | null
          opening_stock_crates?: number
          opening_stock_pieces?: number
          period_end?: string
          period_start?: string
          period_type?: string
          status?: string
          total_production_crates?: number
          total_production_pieces?: number
          total_sales_crates?: number
          total_sales_pieces?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reconciliations_balanced_by_fkey"
            columns: ["balanced_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reconciliations_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_recounts: {
        Row: {
          actual_animal_count: number
          actual_crates: number
          actual_pieces: number
          baseline_id: string | null
          batch_id: string | null
          branch_id: string | null
          created_at: string
          expected_animal_count: number
          expected_crates: number
          expected_pieces: number
          id: string
          item_type: string
          notes: string | null
          recorded_by: string
          recount_at: string
          variance_animals: number
          variance_pieces: number
        }
        ComputedFields: never
        Insert: {
          actual_animal_count?: number
          actual_crates?: number
          actual_pieces?: number
          baseline_id?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string
          expected_animal_count?: number
          expected_crates?: number
          expected_pieces?: number
          id?: string
          item_type: string
          notes?: string | null
          recorded_by: string
          recount_at?: string
          variance_animals?: number
          variance_pieces?: number
        }
        Update: {
          actual_animal_count?: number
          actual_crates?: number
          actual_pieces?: number
          baseline_id?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string
          expected_animal_count?: number
          expected_crates?: number
          expected_pieces?: number
          id?: string
          item_type?: string
          notes?: string | null
          recorded_by?: string
          recount_at?: string
          variance_animals?: number
          variance_pieces?: number
        }
        Relationships: []
      }
      supplier_pricing_history: {
        Row: {
          created_at: string
          effective_date: string
          feed_type_id: string | null
          id: string
          notes: string | null
          price_per_unit: number
          product_name: string
          supplier_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_date?: string
          feed_type_id?: string | null
          id?: string
          notes?: string | null
          price_per_unit: number
          product_name: string
          supplier_id: string
          unit?: string
        }
        Update: {
          created_at?: string
          effective_date?: string
          feed_type_id?: string | null
          id?: string
          notes?: string | null
          price_per_unit?: number
          product_name?: string
          supplier_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_pricing_history_feed_type_id_fkey"
            columns: ["feed_type_id"]
            isOneToOne: false
            referencedRelation: "feed_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_pricing_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          branch_id: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          supplier_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          branch_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          supplier_type?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          branch_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          supplier_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      supplies: {
        Row: {
          branch_id: string | null
          category: string
          created_at: string
          current_stock: number
          id: string
          name: string
          notes: string | null
          reorder_point: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          category?: string
          created_at?: string
          current_stock?: number
          id?: string
          name: string
          notes?: string | null
          reorder_point?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          category?: string
          created_at?: string
          current_stock?: number
          id?: string
          name?: string
          notes?: string | null
          reorder_point?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      supply_movements: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          movement_date: string
          movement_type: string
          notes: string | null
          quantity: number
          recorded_by: string
          supply_id: string
          total_cost: number | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          movement_date?: string
          movement_type: string
          notes?: string | null
          quantity: number
          recorded_by: string
          supply_id: string
          total_cost?: number | null
          unit_cost?: number | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          movement_date?: string
          movement_type?: string
          notes?: string | null
          quantity?: number
          recorded_by?: string
          supply_id?: string
          total_cost?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supply_movements_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
        ]
      }
      task_templates: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          is_active: boolean
          sort_order: number
          task_name: string
          task_period: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          task_name: string
          task_period?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          task_name?: string
          task_period?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vaccination_records: {
        Row: {
          administered_by: string | null
          administered_date: string
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          id: string
          livestock_category_id: string
          next_due_date: string
          notes: string | null
          vaccination_type_id: string
        }
        ComputedFields: never
        Insert: {
          administered_by?: string | null
          administered_date?: string
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          id?: string
          livestock_category_id: string
          next_due_date: string
          notes?: string | null
          vaccination_type_id: string
        }
        Update: {
          administered_by?: string | null
          administered_date?: string
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          id?: string
          livestock_category_id?: string
          next_due_date?: string
          notes?: string | null
          vaccination_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vaccination_records_administered_by_fkey"
            columns: ["administered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_records_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_records_vaccination_type_id_fkey"
            columns: ["vaccination_type_id"]
            isOneToOne: false
            referencedRelation: "vaccination_types"
            referencedColumns: ["id"]
          },
        ]
      }
      vaccination_schedules: {
        Row: {
          branch_id: string | null
          created_at: string | null
          id: string
          is_active: boolean
          last_reminder_sent: string | null
          livestock_category_id: string
          start_date: string
          updated_at: string | null
          vaccination_type_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_reminder_sent?: string | null
          livestock_category_id: string
          start_date?: string
          updated_at?: string | null
          vaccination_type_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_reminder_sent?: string | null
          livestock_category_id?: string
          start_date?: string
          updated_at?: string | null
          vaccination_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vaccination_schedules_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_schedules_livestock_category_id_fkey"
            columns: ["livestock_category_id"]
            isOneToOne: false
            referencedRelation: "livestock_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vaccination_schedules_vaccination_type_id_fkey"
            columns: ["vaccination_type_id"]
            isOneToOne: false
            referencedRelation: "vaccination_types"
            referencedColumns: ["id"]
          },
        ]
      }
      vaccination_types: {
        Row: {
          branch_id: string | null
          created_at: string | null
          description: string | null
          id: string
          interval_weeks: number
          name: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          interval_weeks?: number
          name: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          interval_weeks?: number
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "vaccination_types_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      vet_visit_logs: {
        Row: {
          batch_id: string | null
          branch_id: string | null
          cost: number | null
          created_at: string
          diagnosis: string
          follow_up_date: string | null
          id: string
          notes: string | null
          photo_url: string | null
          prescription: string | null
          recorded_by: string
          treatment: string | null
          updated_at: string
          vet_name: string
          visit_date: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          branch_id?: string | null
          cost?: number | null
          created_at?: string
          diagnosis: string
          follow_up_date?: string | null
          id?: string
          notes?: string | null
          photo_url?: string | null
          prescription?: string | null
          recorded_by: string
          treatment?: string | null
          updated_at?: string
          vet_name: string
          visit_date?: string
        }
        Update: {
          batch_id?: string | null
          branch_id?: string | null
          cost?: number | null
          created_at?: string
          diagnosis?: string
          follow_up_date?: string | null
          id?: string
          notes?: string | null
          photo_url?: string | null
          prescription?: string | null
          recorded_by?: string
          treatment?: string | null
          updated_at?: string
          vet_name?: string
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "vet_visit_logs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vet_visit_logs_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vet_visit_logs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_withdrawals: {
        Row: {
          admin_note: string | null
          amount: number
          batch_id: string | null
          created_at: string
          id: string
          profile_id: string
          request_note: string | null
          requested_at: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          batch_id?: string | null
          created_at?: string
          id?: string
          profile_id: string
          request_note?: string | null
          requested_at?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          batch_id?: string | null
          created_at?: string
          id?: string
          profile_id?: string
          request_note?: string | null
          requested_at?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_withdrawals_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "livestock_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_withdrawals_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_withdrawals_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      worker_reviews: {
        Row: {
          balance_debt_amount: number
          created_at: string
          equipment_debt_amount: number
          equipment_debt_description: string | null
          has_balance_debt: boolean
          has_equipment_debt: boolean
          id: string
          review_month: number
          review_text: string
          review_year: number
          reviewer_id: string
          salary_amount: number
          salary_expense_id: string | null
          score: number
          total_debt: number
          updated_at: string
          view_count: number
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          balance_debt_amount?: number
          created_at?: string
          equipment_debt_amount?: number
          equipment_debt_description?: string | null
          has_balance_debt?: boolean
          has_equipment_debt?: boolean
          id?: string
          review_month: number
          review_text: string
          review_year: number
          reviewer_id: string
          salary_amount?: number
          salary_expense_id?: string | null
          score: number
          total_debt?: number
          updated_at?: string
          view_count?: number
          worker_id: string
        }
        Update: {
          balance_debt_amount?: number
          created_at?: string
          equipment_debt_amount?: number
          equipment_debt_description?: string | null
          has_balance_debt?: boolean
          has_equipment_debt?: boolean
          id?: string
          review_month?: number
          review_text?: string
          review_year?: number
          reviewer_id?: string
          salary_amount?: number
          salary_expense_id?: string | null
          score?: number
          total_debt?: number
          updated_at?: string
          view_count?: number
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worker_reviews_salary_expense_id_fkey"
            columns: ["salary_expense_id"]
            isOneToOne: false
            referencedRelation: "miscellaneous_expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worker_reviews_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      worker_salary_settings: {
        Row: {
          created_at: string
          effective_from: string
          id: string
          monthly_salary: number
          notes: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_from?: string
          id?: string
          monthly_salary?: number
          notes?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          created_at?: string
          effective_from?: string
          id?: string
          monthly_salary?: number
          notes?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_salary_settings_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      confirm_stock_available: {
        Args: { _batch_id: string }
        Returns: undefined
      }
      get_batch_financials: {
        Args: { _batch_id: string }
        Returns: {
          admin_contribution: number
          budget: number
          gross_profit: number
          partner_contribution: number
          remaining_budget: number
          total_expenses: number
          total_sales: number
        }[]
      }
      get_batch_trace: { Args: { _batch_id: string }; Returns: Json }
      get_partner_wallet: {
        Args: { _profile_id: string }
        Returns: {
          available_balance: number
          pending_withdrawals: number
          total_earned: number
          total_withdrawn: number
        }[]
      }
      has_app_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      increment_batch_ages: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_app_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_farm_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_farm_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_partner: { Args: Record<PropertyKey, never>; Returns: boolean }
      loyalty_can_record_sale: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      loyalty_can_view_account: {
        Args: { _account_id: string }
        Returns: boolean
      }
      loyalty_has_permission: { Args: { _redeem?: boolean }; Returns: boolean }
      loyalty_record_sale_and_stamp: {
        Args: {
          _amount_paid?: number
          _batch_id?: string
          _branch_id?: string
          _customer_id: string
          _payment_status?: string
          _price_per_unit: number
          _product_name: string
          _product_type: string
          _quantity: number
          _sale_date?: string
          _unit: string
        }
        Returns: Json
      }
      loyalty_redeem_reward: { Args: { _reward_id: string }; Returns: Json }
      loyalty_reset_cycle: {
        Args: { _account_id: string; _note?: string }
        Returns: Json
      }
      loyalty_restore_streak: {
        Args: { _account_id: string; _note?: string }
        Returns: Json
      }
      manager_can_read: { Args: { _created_at: string }; Returns: boolean }
      manager_can_read_record: {
        Args: { _batch_id: string; _created_at: string }
        Returns: boolean
      }
      manager_can_read_sale: {
        Args: { _batch_id: string; _created_at: string; _sale_id: string }
        Returns: boolean
      }
      manager_has_pending_report: {
        Args: { _manager_id?: string }
        Returns: boolean
      }
      manager_is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      manager_required_report_month: {
        Args: { _now?: string; _onboarded_at: string }
        Returns: string
      }
      market_create_order:
        | { Args: { _customer: Json; _items: Json }; Returns: Json }
        | {
            Args: { _customer: Json; _items: Json; _mode: string }
            Returns: Json
          }
      market_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      market_mark_paid: { Args: { _id: string }; Returns: undefined }
      market_settle_stock: { Args: { _id: string }; Returns: undefined }
      market_update_order: {
        Args: { _id: string; _note: string; _status: string }
        Returns: undefined
      }
      partner_has_batch: { Args: { _batch_id: string }; Returns: boolean }
      recalc_batch_quantity: { Args: { _batch_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "worker" | "partner" | "farm_manager"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "worker", "partner", "farm_manager"],
    },
  },
} as const
