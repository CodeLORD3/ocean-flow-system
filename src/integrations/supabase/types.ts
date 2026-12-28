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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      about_us_settings: {
        Row: {
          hero_description: string | null
          hero_subtitle: string | null
          hero_title: string | null
          id: string
          mission_text: string | null
          team_json: Json | null
          updated_at: string
          values_json: Json | null
        }
        ComputedFields: never
        Insert: {
          hero_description?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: string
          mission_text?: string | null
          team_json?: Json | null
          updated_at?: string
          values_json?: Json | null
        }
        Update: {
          hero_description?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: string
          mission_text?: string | null
          team_json?: Json | null
          updated_at?: string
          values_json?: Json | null
        }
        Relationships: []
      }
      abp_consignments: {
        Row: {
          category: number
          collected_date: string
          created_at: string
          created_by: string | null
          document_number: string | null
          file_name: string | null
          file_path: string | null
          id: string
          location_id: string | null
          note: string | null
          quantity_kg: number | null
          receiver_approval_number: string | null
          receiver_name: string
          store_id: string | null
          transporter_approval_number: string | null
          transporter_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: number
          collected_date?: string
          created_at?: string
          created_by?: string | null
          document_number?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          location_id?: string | null
          note?: string | null
          quantity_kg?: number | null
          receiver_approval_number?: string | null
          receiver_name: string
          store_id?: string | null
          transporter_approval_number?: string | null
          transporter_name?: string | null
          updated_at?: string
        }
        Update: {
          category?: number
          collected_date?: string
          created_at?: string
          created_by?: string | null
          document_number?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          location_id?: string | null
          note?: string | null
          quantity_kg?: number | null
          receiver_approval_number?: string | null
          receiver_name?: string
          store_id?: string | null
          transporter_approval_number?: string | null
          transporter_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abp_consignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abp_consignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abp_consignments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "abp_consignments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abp_consignments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "abp_consignments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abp_consignments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      absence_days: {
        Row: {
          created_at: string
          date: string
          employee_id: string
          end_time: string | null
          extent_pct: number
          hours: number | null
          id: string
          is_overridden: boolean
          request_id: string
          shift_id: string | null
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          employee_id: string
          end_time?: string | null
          extent_pct?: number
          hours?: number | null
          id?: string
          is_overridden?: boolean
          request_id: string
          shift_id?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          employee_id?: string
          end_time?: string | null
          extent_pct?: number
          hours?: number | null
          id?: string
          is_overridden?: boolean
          request_id?: string
          shift_id?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "absence_days_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "absence_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      absence_policies: {
        Row: {
          created_at: string
          default_vacation_days: number
          fk_report_day: number
          id: string
          karens_enabled: boolean
          karens_warning_count: number
          las_warning_days_before: number
          legal_entity_id: string | null
          max_saved_days_per_year: number
          max_saved_years: number
          notes: string | null
          reinjury_window_days: number
          sick_vacation_earning_days: number
          updated_at: string
          vab_vacation_earning: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_vacation_days?: number
          fk_report_day?: number
          id?: string
          karens_enabled?: boolean
          karens_warning_count?: number
          las_warning_days_before?: number
          legal_entity_id?: string | null
          max_saved_days_per_year?: number
          max_saved_years?: number
          notes?: string | null
          reinjury_window_days?: number
          sick_vacation_earning_days?: number
          updated_at?: string
          vab_vacation_earning?: boolean
        }
        Update: {
          created_at?: string
          default_vacation_days?: number
          fk_report_day?: number
          id?: string
          karens_enabled?: boolean
          karens_warning_count?: number
          las_warning_days_before?: number
          legal_entity_id?: string | null
          max_saved_days_per_year?: number
          max_saved_years?: number
          notes?: string | null
          reinjury_window_days?: number
          sick_vacation_earning_days?: number
          updated_at?: string
          vab_vacation_earning?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "absence_policies_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: true
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      absence_request_history: {
        Row: {
          absence_request_id: string
          action: string
          changed_at: string
          changed_by: string | null
          changes: Json | null
          id: string
        }
        ComputedFields: never
        Insert: {
          absence_request_id: string
          action: string
          changed_at?: string
          changed_by?: string | null
          changes?: Json | null
          id?: string
        }
        Update: {
          absence_request_id?: string
          action?: string
          changed_at?: string
          changed_by?: string | null
          changes?: Json | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "absence_request_history_absence_request_id_fkey"
            columns: ["absence_request_id"]
            isOneToOne: false
            referencedRelation: "absence_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      absence_requests: {
        Row: {
          absence_type_id: string
          basis: string
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          date_from: string | null
          date_to: string | null
          days_count: number | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          employee_id: string
          end_date: string | null
          end_time: string | null
          extent_pct: number
          id: string
          legal_entity_id: string | null
          note: string | null
          reason: string | null
          start_date: string
          start_time: string | null
          status: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          absence_type_id: string
          basis?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          date_from?: string | null
          date_to?: string | null
          days_count?: number | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          employee_id: string
          end_date?: string | null
          end_time?: string | null
          extent_pct?: number
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          reason?: string | null
          start_date: string
          start_time?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          absence_type_id?: string
          basis?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          date_from?: string | null
          date_to?: string | null
          days_count?: number | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          employee_id?: string
          end_date?: string | null
          end_time?: string | null
          extent_pct?: number
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          reason?: string | null
          start_date?: string
          start_time?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "absence_requests_absence_type_id_fkey"
            columns: ["absence_type_id"]
            isOneToOne: false
            referencedRelation: "absence_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "absence_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "absence_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      absence_types: {
        Row: {
          affects_vacation_balance: boolean
          code: string
          color_token: string
          created_at: string
          id: string
          is_active: boolean
          is_sick: boolean
          is_vacation_earning: boolean
          name: string
          requires_approval: boolean
          sort_order: number
          updated_at: string
          vacation_earning_max_days: number | null
        }
        ComputedFields: never
        Insert: {
          affects_vacation_balance?: boolean
          code: string
          color_token?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_sick?: boolean
          is_vacation_earning?: boolean
          name: string
          requires_approval?: boolean
          sort_order?: number
          updated_at?: string
          vacation_earning_max_days?: number | null
        }
        Update: {
          affects_vacation_balance?: boolean
          code?: string
          color_token?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_sick?: boolean
          is_vacation_earning?: boolean
          name?: string
          requires_approval?: boolean
          sort_order?: number
          updated_at?: string
          vacation_earning_max_days?: number | null
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action_type: string
          created_at: string
          description: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          performed_by: string | null
          portal: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          description: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          performed_by?: string | null
          portal?: string
          store_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          performed_by?: string | null
          portal?: string
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "activity_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      ai_trigger_log: {
        Row: {
          ai_uppgift_id: number | null
          fel: string | null
          händelse: string
          id: number
          käll_id: string
          källtabell: string
          skapad: string
          webhook_status: string | null
        }
        ComputedFields: never
        Insert: {
          ai_uppgift_id?: number | null
          fel?: string | null
          händelse: string
          id?: never
          käll_id: string
          källtabell: string
          skapad?: string
          webhook_status?: string | null
        }
        Update: {
          ai_uppgift_id?: number | null
          fel?: string | null
          händelse?: string
          id?: never
          käll_id?: string
          källtabell?: string
          skapad?: string
          webhook_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trigger_log_ai_uppgift_id_fkey"
            columns: ["ai_uppgift_id"]
            isOneToOne: false
            referencedRelation: "ai_uppgifter"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trigger_settings: {
        Row: {
          aktiv: boolean
          händelse: string
          hemlighet: string | null
          uppdaterad: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          händelse: string
          hemlighet?: string | null
          uppdaterad?: string
          url?: string | null
        }
        Update: {
          aktiv?: boolean
          händelse?: string
          hemlighet?: string | null
          uppdaterad?: string
          url?: string | null
        }
        Relationships: []
      }
      ai_uppgifter: {
        Row: {
          deadline: string | null
          id: number
          prioritet: number | null
          resultat: string | null
          skapad: string | null
          skapad_av: string | null
          status: string | null
          tilldelad: string | null
          underlag: string | null
          uppdaterad: string | null
          uppdaterad_av: string | null
          uppgift: string
        }
        ComputedFields: never
        Insert: {
          deadline?: string | null
          id?: never
          prioritet?: number | null
          resultat?: string | null
          skapad?: string | null
          skapad_av?: string | null
          status?: string | null
          tilldelad?: string | null
          underlag?: string | null
          uppdaterad?: string | null
          uppdaterad_av?: string | null
          uppgift: string
        }
        Update: {
          deadline?: string | null
          id?: never
          prioritet?: number | null
          resultat?: string | null
          skapad?: string | null
          skapad_av?: string | null
          status?: string | null
          tilldelad?: string | null
          underlag?: string | null
          uppdaterad?: string | null
          uppdaterad_av?: string | null
          uppgift?: string
        }
        Relationships: []
      }
      ai_utkast: {
        Row: {
          ai_generated: boolean
          bilaga_url: string | null
          conv_key: string | null
          foreslagen_kategori: string | null
          id: number
          innehall: string | null
          kanal: string | null
          mottagare: string | null
          segment: string | null
          skapad: string | null
          skapad_av: string | null
          skickad: string | null
          slutlig_text: string | null
          status: string | null
          telegram_message_id: string | null
          titel: string
          typ: string | null
          uppdaterad: string | null
          uppdaterad_av: string | null
          utfall: string | null
          utfall_av: string | null
          utfall_tid: string | null
          vd_kommentar: string | null
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          bilaga_url?: string | null
          conv_key?: string | null
          foreslagen_kategori?: string | null
          id?: never
          innehall?: string | null
          kanal?: string | null
          mottagare?: string | null
          segment?: string | null
          skapad?: string | null
          skapad_av?: string | null
          skickad?: string | null
          slutlig_text?: string | null
          status?: string | null
          telegram_message_id?: string | null
          titel: string
          typ?: string | null
          uppdaterad?: string | null
          uppdaterad_av?: string | null
          utfall?: string | null
          utfall_av?: string | null
          utfall_tid?: string | null
          vd_kommentar?: string | null
        }
        Update: {
          ai_generated?: boolean
          bilaga_url?: string | null
          conv_key?: string | null
          foreslagen_kategori?: string | null
          id?: never
          innehall?: string | null
          kanal?: string | null
          mottagare?: string | null
          segment?: string | null
          skapad?: string | null
          skapad_av?: string | null
          skickad?: string | null
          slutlig_text?: string | null
          status?: string | null
          telegram_message_id?: string | null
          titel?: string
          typ?: string | null
          uppdaterad?: string | null
          uppdaterad_av?: string | null
          utfall?: string | null
          utfall_av?: string | null
          utfall_tid?: string | null
          vd_kommentar?: string | null
        }
        Relationships: []
      }
      allergens: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          label: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      attestation_journal: {
        Row: {
          action: string
          actor_id: string | null
          attestation_id: string
          basis: string | null
          created_at: string
          id: string
          minutes_after: number | null
          minutes_before: number | null
          note: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          attestation_id: string
          basis?: string | null
          created_at?: string
          id?: string
          minutes_after?: number | null
          minutes_before?: number | null
          note?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          attestation_id?: string
          basis?: string | null
          created_at?: string
          id?: string
          minutes_after?: number | null
          minutes_before?: number | null
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attestation_journal_attestation_id_fkey"
            columns: ["attestation_id"]
            isOneToOne: false
            referencedRelation: "attestations"
            referencedColumns: ["id"]
          },
        ]
      }
      attestations: {
        Row: {
          approved_minutes: number | null
          basis: string | null
          computed: NonNullable<Json>
          created_at: string
          date: string
          decided_at: string | null
          decided_by: string | null
          deviation_type: string
          employee_id: string
          id: string
          legal_entity_id: string | null
          part_decisions: NonNullable<Json>
          payroll_in: string | null
          payroll_out: string | null
          schedule_baseline: Json | null
          shift_id: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_minutes?: number | null
          basis?: string | null
          computed?: NonNullable<Json>
          created_at?: string
          date: string
          decided_at?: string | null
          decided_by?: string | null
          deviation_type?: string
          employee_id: string
          id?: string
          legal_entity_id?: string | null
          part_decisions?: NonNullable<Json>
          payroll_in?: string | null
          payroll_out?: string | null
          schedule_baseline?: Json | null
          shift_id?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          approved_minutes?: number | null
          basis?: string | null
          computed?: NonNullable<Json>
          created_at?: string
          date?: string
          decided_at?: string | null
          decided_by?: string | null
          deviation_type?: string
          employee_id?: string
          id?: string
          legal_entity_id?: string | null
          part_decisions?: NonNullable<Json>
          payroll_in?: string | null
          payroll_out?: string | null
          schedule_baseline?: Json | null
          shift_id?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attestations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attestations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attestations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "attestations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attestations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      auction_calcs: {
        Row: {
          actual_price: number | null
          bid_price: number | null
          calc_date: string
          created_at: string
          created_by: string | null
          cut_model: string | null
          detail_prices: NonNullable<Json>
          id: string
          max_price_gbg: number | null
          max_price_sthlm: number | null
          note: string | null
          raw_form: string
          raw_quantity: number
          species_group: string
          updated_at: string
          yield_pct: number | null
        }
        ComputedFields: never
        Insert: {
          actual_price?: number | null
          bid_price?: number | null
          calc_date?: string
          created_at?: string
          created_by?: string | null
          cut_model?: string | null
          detail_prices?: NonNullable<Json>
          id?: string
          max_price_gbg?: number | null
          max_price_sthlm?: number | null
          note?: string | null
          raw_form?: string
          raw_quantity?: number
          species_group: string
          updated_at?: string
          yield_pct?: number | null
        }
        Update: {
          actual_price?: number | null
          bid_price?: number | null
          calc_date?: string
          created_at?: string
          created_by?: string | null
          cut_model?: string | null
          detail_prices?: NonNullable<Json>
          id?: string
          max_price_gbg?: number | null
          max_price_sthlm?: number | null
          note?: string | null
          raw_form?: string
          raw_quantity?: number
          species_group?: string
          updated_at?: string
          yield_pct?: number | null
        }
        Relationships: []
      }
      auction_purchases: {
        Row: {
          box_photo_url: string | null
          box_photo_urls: string[] | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_reason: string | null
          client_key: string
          colli: number
          created_at: string
          created_by: string | null
          destination: string | null
          id: string
          location_id: string | null
          lot_id: string | null
          movement_id: string | null
          note: string | null
          price_per_kg: number
          purchase_date: string
          status: string
          suggestions: NonNullable<Json>
          suggestions_confirmed_at: string | null
          suggestions_confirmed_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          box_photo_url?: string | null
          box_photo_urls?: string[] | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          client_key: string
          colli?: number
          created_at?: string
          created_by?: string | null
          destination?: string | null
          id?: string
          location_id?: string | null
          lot_id?: string | null
          movement_id?: string | null
          note?: string | null
          price_per_kg: number
          purchase_date?: string
          status?: string
          suggestions?: NonNullable<Json>
          suggestions_confirmed_at?: string | null
          suggestions_confirmed_by?: string | null
          updated_at?: string
        }
        Update: {
          box_photo_url?: string | null
          box_photo_urls?: string[] | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          client_key?: string
          colli?: number
          created_at?: string
          created_by?: string | null
          destination?: string | null
          id?: string
          location_id?: string | null
          lot_id?: string | null
          movement_id?: string | null
          note?: string | null
          price_per_kg?: number
          purchase_date?: string
          status?: string
          suggestions?: NonNullable<Json>
          suggestions_confirmed_at?: string | null
          suggestions_confirmed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "auction_purchases_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "auction_purchases_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_purchases_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "auction_purchases_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_purchases_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_purchases_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["fix_movement_id"]
          },
        ]
      }
      authority_case_links: {
        Row: {
          case_id: string
          id: string
          link_id: string
          link_type: string
          skapad: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          id?: string
          link_id: string
          link_type: string
          skapad?: string
        }
        Update: {
          case_id?: string
          id?: string
          link_id?: string
          link_type?: string
          skapad?: string
        }
        Relationships: [
          {
            foreignKeyName: "authority_case_links_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "authority_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      authority_cases: {
        Row: {
          ansvarig: string | null
          atgard: string | null
          beslutsdatum: string | null
          bevis: NonNullable<Json>
          deadline: string | null
          diarienummer: string | null
          id: string
          krav: string
          legal_entity_id: string
          myndighet: string
          skapad: string
          status: string
          store_id: string | null
          uppdaterad: string
        }
        ComputedFields: never
        Insert: {
          ansvarig?: string | null
          atgard?: string | null
          beslutsdatum?: string | null
          bevis?: NonNullable<Json>
          deadline?: string | null
          diarienummer?: string | null
          id?: string
          krav: string
          legal_entity_id: string
          myndighet: string
          skapad?: string
          status?: string
          store_id?: string | null
          uppdaterad?: string
        }
        Update: {
          ansvarig?: string | null
          atgard?: string | null
          beslutsdatum?: string | null
          bevis?: NonNullable<Json>
          deadline?: string | null
          diarienummer?: string | null
          id?: string
          krav?: string
          legal_entity_id?: string
          myndighet?: string
          skapad?: string
          status?: string
          store_id?: string | null
          uppdaterad?: string
        }
        Relationships: [
          {
            foreignKeyName: "authority_cases_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "authority_cases_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "authority_cases_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_cases_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      availability: {
        Row: {
          created_at: string
          created_by: string | null
          date: string | null
          employee_id: string
          from_time: string
          id: string
          note: string | null
          to_time: string
          type: string
          updated_at: string
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date?: string | null
          employee_id: string
          from_time: string
          id?: string
          note?: string | null
          to_time: string
          type: string
          updated_at?: string
          weekday?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string | null
          employee_id?: string
          from_time?: string
          id?: string
          note?: string | null
          to_time?: string
          type?: string
          updated_at?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_balances: {
        Row: {
          balance: number
          balance_date: string
          created_at: string
          id: string
          legal_entity_code: string
          note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance: number
          balance_date: string
          created_at?: string
          id?: string
          legal_entity_code: string
          note?: string | null
          updated_at?: string
        }
        Update: {
          balance?: number
          balance_date?: string
          created_at?: string
          id?: string
          legal_entity_code?: string
          note?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      batch_allocations: {
        Row: {
          allocated_at: string
          article_id: string
          batch_id: string
          id: string
          quantity: number
          source_id: string
          source_type: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          allocated_at?: string
          article_id: string
          batch_id: string
          id?: string
          quantity: number
          source_id: string
          source_type: string
          unit: string
        }
        Update: {
          allocated_at?: string
          article_id?: string
          batch_id?: string
          id?: string
          quantity?: number
          source_id?: string
          source_type?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_allocations_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "makrilltrade_batches_cache"
            referencedColumns: ["batch_id"]
          },
        ]
      }
      benefits: {
        Row: {
          active: boolean
          annual_limit: number | null
          basis: number | null
          basis_unit: string | null
          benefit_type: string
          calculation_rule: NonNullable<Json>
          created_at: string
          employee_id: string
          employment_id: string | null
          id: string
          legal_entity_id: string
          meals_included: boolean
          notes: string | null
          receipt_ref: string | null
          store_id: string | null
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_limit?: number | null
          basis?: number | null
          basis_unit?: string | null
          benefit_type: string
          calculation_rule?: NonNullable<Json>
          created_at?: string
          employee_id: string
          employment_id?: string | null
          id?: string
          legal_entity_id: string
          meals_included?: boolean
          notes?: string | null
          receipt_ref?: string | null
          store_id?: string | null
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          active?: boolean
          annual_limit?: number | null
          basis?: number | null
          basis_unit?: string | null
          benefit_type?: string
          calculation_rule?: NonNullable<Json>
          created_at?: string
          employee_id?: string
          employment_id?: string | null
          id?: string
          legal_entity_id?: string
          meals_included?: boolean
          notes?: string | null
          receipt_ref?: string | null
          store_id?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      booking_block_audit: {
        Row: {
          action: string
          actor_name: string | null
          actor_user_id: string | null
          created_at: string
          customer_id: string
          id: string
          phone_normalized: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_name?: string | null
          actor_user_id?: string | null
          created_at?: string
          customer_id: string
          id?: string
          phone_normalized?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          actor_name?: string | null
          actor_user_id?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          phone_normalized?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_block_audit_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers_retail"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_guard_events: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          ip: string | null
          kind: string
          phone_normalized: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          ip?: string | null
          kind: string
          phone_normalized?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          ip?: string | null
          kind?: string
          phone_normalized?: string | null
        }
        Relationships: []
      }
      booking_otp: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          created_ip: string | null
          expires_at: string
          id: string
          phone_normalized: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          created_ip?: string | null
          expires_at: string
          id?: string
          phone_normalized: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          created_ip?: string | null
          expires_at?: string
          id?: string
          phone_normalized?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      booking_rate_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          window_start: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      break_exemption_entities: {
        Row: {
          created_at: string
          created_by: string | null
          decided_by: string | null
          id: string
          legal_entity_id: string
          reason: string
          valid_from: string
          valid_to: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decided_by?: string | null
          id?: string
          legal_entity_id: string
          reason: string
          valid_from: string
          valid_to: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decided_by?: string | null
          id?: string
          legal_entity_id?: string
          reason?: string
          valid_from?: string
          valid_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "break_exemption_entities_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      break_exemptions: {
        Row: {
          created_at: string
          created_by: string | null
          decided_by: string | null
          employee_id: string
          id: string
          reason: string
          valid_from: string
          valid_to: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decided_by?: string | null
          employee_id: string
          id?: string
          reason: string
          valid_from: string
          valid_to: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decided_by?: string | null
          employee_id?: string
          id?: string
          reason?: string
          valid_from?: string
          valid_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "break_exemptions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      bug_report_states: {
        Row: {
          created_at: string
          log_id: string
          note: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          log_id: string
          note?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          log_id?: string
          note?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bug_report_states_log_id_fkey"
            columns: ["log_id"]
            isOneToOne: true
            referencedRelation: "activity_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          exempt_species_data: boolean
          id: string
          name: string
          sku_prefix: string | null
          traceability_exempt: boolean
          visible_store_ids: string[]
          wholesale_visible: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          exempt_species_data?: boolean
          id?: string
          name: string
          sku_prefix?: string | null
          traceability_exempt?: boolean
          visible_store_ids?: string[]
          wholesale_visible?: boolean
        }
        Update: {
          created_at?: string | null
          exempt_species_data?: boolean
          id?: string
          name?: string
          sku_prefix?: string | null
          traceability_exempt?: boolean
          visible_store_ids?: string[]
          wholesale_visible?: boolean
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          created_by_staff_id: string | null
          id: string
          last_message_at: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          last_message_at?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          last_message_at?: string
          title?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string | null
          conversation_id: string
          created_at: string
          id: string
          image_url: string | null
          is_important: boolean
          sender_name: string | null
          sender_portal_key: string
          sender_portal_name: string | null
          sender_staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_important?: boolean
          sender_name?: string | null
          sender_portal_key: string
          sender_portal_name?: string | null
          sender_staff_id?: string | null
        }
        Update: {
          body?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_important?: boolean
          sender_name?: string | null
          sender_portal_key?: string
          sender_portal_name?: string | null
          sender_staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          portal_key: string
          portal_name: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          portal_key: string
          portal_name?: string | null
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          portal_key?: string
          portal_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reads: {
        Row: {
          conversation_id: string
          id: string
          last_read_at: string
          portal_key: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          last_read_at?: string
          portal_key: string
        }
        Update: {
          conversation_id?: string
          id?: string
          last_read_at?: string
          portal_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_days: {
        Row: {
          checklist_date: string
          completed_at: string | null
          completed_by_name: string | null
          created_at: string
          id: string
          page_comments: NonNullable<Json>
          responsible_name: string | null
          responsible_staff_id: string | null
          shift: string
          status: string
          store_id: string
          template_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist_date: string
          completed_at?: string | null
          completed_by_name?: string | null
          created_at?: string
          id?: string
          page_comments?: NonNullable<Json>
          responsible_name?: string | null
          responsible_staff_id?: string | null
          shift?: string
          status?: string
          store_id: string
          template_id?: string
          updated_at?: string
        }
        Update: {
          checklist_date?: string
          completed_at?: string | null
          completed_by_name?: string | null
          created_at?: string
          id?: string
          page_comments?: NonNullable<Json>
          responsible_name?: string | null
          responsible_staff_id?: string | null
          shift?: string
          status?: string
          store_id?: string
          template_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_days_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_days_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_days_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_def_points: {
        Row: {
          created_at: string
          def_id: string
          id: string
          max_value: number | null
          min_value: number | null
          point_type: string
          sort_order: number
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          def_id: string
          id?: string
          max_value?: number | null
          min_value?: number | null
          point_type?: string
          sort_order?: number
          text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          def_id?: string
          id?: string
          max_value?: number | null
          min_value?: number | null
          point_type?: string
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_def_points_def_id_fkey"
            columns: ["def_id"]
            isOneToOne: false
            referencedRelation: "checklist_defs"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_defs: {
        Row: {
          active: boolean
          category: string
          created_at: string
          id: string
          name: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          id?: string
          name: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          id?: string
          name?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_defs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_defs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_defs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      checklist_items: {
        Row: {
          active_minutes: number | null
          actual_minutes: number | null
          assigned_staff_id: string | null
          category: string | null
          category_id: string | null
          completed_by_staff_id: string | null
          completion_note: string | null
          completion_value: number | null
          created_at: string
          day_id: string
          daypart: string | null
          done: boolean
          done_at: string | null
          estimated_minutes: number | null
          finished_at: string | null
          guide: Json | null
          id: string
          important_note: string | null
          instructions: Json | null
          link_url: string | null
          map_object_id: string | null
          note: string | null
          paused_minutes: number | null
          recipe_id: string | null
          requires_note: boolean
          requires_photo: boolean
          requires_value: boolean
          run_status: string
          section: string
          signature: string | null
          sort_order: number
          specific_time: string | null
          started_at: string | null
          started_by_staff_id: string | null
          task: string
          template_item_id: string | null
          time_from: string | null
          time_label: string | null
          time_source: string | null
          time_to: string | null
          updated_at: string
          value_label: string | null
          work_type: string | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          active_minutes?: number | null
          actual_minutes?: number | null
          assigned_staff_id?: string | null
          category?: string | null
          category_id?: string | null
          completed_by_staff_id?: string | null
          completion_note?: string | null
          completion_value?: number | null
          created_at?: string
          day_id: string
          daypart?: string | null
          done?: boolean
          done_at?: string | null
          estimated_minutes?: number | null
          finished_at?: string | null
          guide?: Json | null
          id?: string
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          note?: string | null
          paused_minutes?: number | null
          recipe_id?: string | null
          requires_note?: boolean
          requires_photo?: boolean
          requires_value?: boolean
          run_status?: string
          section: string
          signature?: string | null
          sort_order?: number
          specific_time?: string | null
          started_at?: string | null
          started_by_staff_id?: string | null
          task: string
          template_item_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_source?: string | null
          time_to?: string | null
          updated_at?: string
          value_label?: string | null
          work_type?: string | null
          zone_id?: string | null
        }
        Update: {
          active_minutes?: number | null
          actual_minutes?: number | null
          assigned_staff_id?: string | null
          category?: string | null
          category_id?: string | null
          completed_by_staff_id?: string | null
          completion_note?: string | null
          completion_value?: number | null
          created_at?: string
          day_id?: string
          daypart?: string | null
          done?: boolean
          done_at?: string | null
          estimated_minutes?: number | null
          finished_at?: string | null
          guide?: Json | null
          id?: string
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          note?: string | null
          paused_minutes?: number | null
          recipe_id?: string | null
          requires_note?: boolean
          requires_photo?: boolean
          requires_value?: boolean
          run_status?: string
          section?: string
          signature?: string | null
          sort_order?: number
          specific_time?: string | null
          started_at?: string | null
          started_by_staff_id?: string | null
          task?: string
          template_item_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_source?: string | null
          time_to?: string | null
          updated_at?: string
          value_label?: string | null
          work_type?: string | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_completed_by_staff_id_fkey"
            columns: ["completed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_completed_by_staff_id_fkey"
            columns: ["completed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "checklist_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "production_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_run_results: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          image_id: string | null
          point_id: string
          recorded_at: string
          result: string | null
          run_id: string
          staff_id: string | null
          updated_at: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          image_id?: string | null
          point_id: string
          recorded_at?: string
          result?: string | null
          run_id: string
          staff_id?: string | null
          updated_at?: string
          value?: number | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          image_id?: string | null
          point_id?: string
          recorded_at?: string
          result?: string | null
          run_id?: string
          staff_id?: string | null
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_run_results_point_id_fkey"
            columns: ["point_id"]
            isOneToOne: false
            referencedRelation: "checklist_def_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_run_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "checklist_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_runs: {
        Row: {
          created_at: string
          def_id: string
          id: string
          locked: boolean
          run_date: string
          run_time: string | null
          signed_at: string | null
          signed_by: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          def_id: string
          id?: string
          locked?: boolean
          run_date?: string
          run_time?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          def_id?: string
          id?: string
          locked?: boolean
          run_date?: string
          run_time?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_runs_def_id_fkey"
            columns: ["def_id"]
            isOneToOne: false
            referencedRelation: "checklist_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_runs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      checklist_signature_requests: {
        Row: {
          created_at: string
          day_id: string | null
          id: string
          item_id: string
          previous_signature: string | null
          requested_by_name: string | null
          requested_by_staff_id: string | null
          requested_signature: string
          responded_at: string | null
          status: string
          store_id: string | null
          target_staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_id?: string | null
          id?: string
          item_id: string
          previous_signature?: string | null
          requested_by_name?: string | null
          requested_by_staff_id?: string | null
          requested_signature: string
          responded_at?: string | null
          status?: string
          store_id?: string | null
          target_staff_id?: string | null
        }
        Update: {
          created_at?: string
          day_id?: string | null
          id?: string
          item_id?: string
          previous_signature?: string | null
          requested_by_name?: string | null
          requested_by_staff_id?: string | null
          requested_signature?: string
          responded_at?: string | null
          status?: string
          store_id?: string | null
          target_staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_signature_requests_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "checklist_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_requested_by_staff_id_fkey"
            columns: ["requested_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_requested_by_staff_id_fkey"
            columns: ["requested_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_target_staff_id_fkey"
            columns: ["target_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_signature_requests_target_staff_id_fkey"
            columns: ["target_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_template_items: {
        Row: {
          active: boolean
          assigned_staff_id: string | null
          auto_start: boolean
          category: string | null
          category_id: string | null
          created_at: string
          daypart: string | null
          estimated_minutes: number | null
          guide: Json | null
          id: string
          important_note: string | null
          instructions: Json | null
          link_url: string | null
          map_object_id: string | null
          recipe_id: string | null
          requires_checklist_def_id: string | null
          requires_note: boolean
          requires_photo: boolean
          requires_value: boolean
          section: string
          sort_order: number
          specific_time: string | null
          standard_id: string | null
          std_check_minutes: number | null
          std_do_minutes: number | null
          std_fetch_minutes: number | null
          std_prepare_minutes: number | null
          std_restore_minutes: number | null
          store_id: string | null
          task: string
          template_id: string
          time_from: string | null
          time_label: string | null
          time_to: string | null
          updated_at: string
          value_label: string | null
          variant_note: string | null
          variant_of: string | null
          weekdays: number[] | null
          work_type: string | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assigned_staff_id?: string | null
          auto_start?: boolean
          category?: string | null
          category_id?: string | null
          created_at?: string
          daypart?: string | null
          estimated_minutes?: number | null
          guide?: Json | null
          id?: string
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          recipe_id?: string | null
          requires_checklist_def_id?: string | null
          requires_note?: boolean
          requires_photo?: boolean
          requires_value?: boolean
          section: string
          sort_order?: number
          specific_time?: string | null
          standard_id?: string | null
          std_check_minutes?: number | null
          std_do_minutes?: number | null
          std_fetch_minutes?: number | null
          std_prepare_minutes?: number | null
          std_restore_minutes?: number | null
          store_id?: string | null
          task: string
          template_id?: string
          time_from?: string | null
          time_label?: string | null
          time_to?: string | null
          updated_at?: string
          value_label?: string | null
          variant_note?: string | null
          variant_of?: string | null
          weekdays?: number[] | null
          work_type?: string | null
          zone_id?: string | null
        }
        Update: {
          active?: boolean
          assigned_staff_id?: string | null
          auto_start?: boolean
          category?: string | null
          category_id?: string | null
          created_at?: string
          daypart?: string | null
          estimated_minutes?: number | null
          guide?: Json | null
          id?: string
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          recipe_id?: string | null
          requires_checklist_def_id?: string | null
          requires_note?: boolean
          requires_photo?: boolean
          requires_value?: boolean
          section?: string
          sort_order?: number
          specific_time?: string | null
          standard_id?: string | null
          std_check_minutes?: number | null
          std_do_minutes?: number | null
          std_fetch_minutes?: number | null
          std_prepare_minutes?: number | null
          std_restore_minutes?: number | null
          store_id?: string | null
          task?: string
          template_id?: string
          time_from?: string | null
          time_label?: string | null
          time_to?: string | null
          updated_at?: string
          value_label?: string | null
          variant_note?: string | null
          variant_of?: string | null
          weekdays?: number[] | null
          work_type?: string | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_template_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "production_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_requires_checklist_def_id_fkey"
            columns: ["requires_checklist_def_id"]
            isOneToOne: false
            referencedRelation: "checklist_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          sort_order: number
          store_id: string | null
          updated_at: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          sort_order?: number
          store_id?: string | null
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          sort_order?: number
          store_id?: string | null
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "checklist_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      chilling_records: {
        Row: {
          batch_label: string | null
          comment: string | null
          cooked_at: string | null
          created_at: string
          deviation_id: string | null
          duration_minutes: number | null
          end_at: string
          end_temp_c: number
          id: string
          lot_id: string
          recorded_by: string | null
          start_at: string
          start_temp_c: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_label?: string | null
          comment?: string | null
          cooked_at?: string | null
          created_at?: string
          deviation_id?: string | null
          duration_minutes?: number | null
          end_at: string
          end_temp_c: number
          id?: string
          lot_id: string
          recorded_by?: string | null
          start_at: string
          start_temp_c?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          batch_label?: string | null
          comment?: string | null
          cooked_at?: string | null
          created_at?: string
          deviation_id?: string | null
          duration_minutes?: number | null
          end_at?: string
          end_temp_c?: number
          id?: string
          lot_id?: string
          recorded_by?: string | null
          start_at?: string
          start_temp_c?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chilling_records_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chilling_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "chilling_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chilling_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chilling_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      clock_out_helpers: {
        Row: {
          created_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      clock_pending_registrations: {
        Row: {
          attempts: number
          created_at: string
          employee_id: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          identifier_masked: string | null
          legal_entity_id: string | null
          occurred_at: string
          pnr_hash: string | null
          pnr_masked: string | null
          stated_name: string | null
          station_id: string | null
          status: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          employee_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          identifier_masked?: string | null
          legal_entity_id?: string | null
          occurred_at?: string
          pnr_hash?: string | null
          pnr_masked?: string | null
          stated_name?: string | null
          station_id?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          employee_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          identifier_masked?: string | null
          legal_entity_id?: string | null
          occurred_at?: string
          pnr_hash?: string | null
          pnr_masked?: string | null
          stated_name?: string | null
          station_id?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clock_pending_registrations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_pending_registrations_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "clock_stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_pending_registrations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "clock_pending_registrations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_pending_registrations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      clock_rate_limits: {
        Row: {
          attempts: number
          blocked_until: string | null
          failure_count: number
          minute_bucket: string
          station_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          blocked_until?: string | null
          failure_count?: number
          minute_bucket: string
          station_id: string
        }
        Update: {
          attempts?: number
          blocked_until?: string | null
          failure_count?: number
          minute_bucket?: string
          station_id?: string
        }
        Relationships: []
      }
      clock_station_sessions: {
        Row: {
          absolute_expires_at: string | null
          created_at: string
          expires_at: string
          id: string
          last_used_at: string
          station_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          absolute_expires_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          last_used_at?: string
          station_id: string
          token_hash: string
        }
        Update: {
          absolute_expires_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string
          station_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "clock_station_sessions_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "clock_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      clock_station_watchdog: {
        Row: {
          alert_count: number
          last_alert_at: string | null
          last_seen_at: string | null
          station_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_count?: number
          last_alert_at?: string | null
          last_seen_at?: string | null
          station_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          alert_count?: number
          last_alert_at?: string | null
          last_seen_at?: string | null
          station_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clock_station_watchdog_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: true
            referencedRelation: "clock_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      clock_stations: {
        Row: {
          activation_code_hash: string
          activation_code_hint: string | null
          code_rotated_at: string
          created_at: string
          id: string
          last_seen_at: string | null
          legal_entity_id: string | null
          name: string
          profile: NonNullable<Json>
          status: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activation_code_hash: string
          activation_code_hint?: string | null
          code_rotated_at?: string
          created_at?: string
          id?: string
          last_seen_at?: string | null
          legal_entity_id?: string | null
          name: string
          profile?: NonNullable<Json>
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          activation_code_hash?: string
          activation_code_hint?: string | null
          code_rotated_at?: string
          created_at?: string
          id?: string
          last_seen_at?: string | null
          legal_entity_id?: string | null
          name?: string
          profile?: NonNullable<Json>
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clock_stations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "clock_stations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_stations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      clock_sync_failures: {
        Row: {
          attempts: number
          cost_center: string | null
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          identifier_cipher: string | null
          identifier_iv: string | null
          identifier_masked: string | null
          legal_entity_id: string | null
          occurred_at: string
          punch_type: string
          queued_at: string | null
          reason: string
          resolution_note: string | null
          resolved_entry_id: string | null
          station_id: string | null
          status: string
          store_id: string | null
          updated_at: string
          work_site_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cost_center?: string | null
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          identifier_cipher?: string | null
          identifier_iv?: string | null
          identifier_masked?: string | null
          legal_entity_id?: string | null
          occurred_at: string
          punch_type: string
          queued_at?: string | null
          reason: string
          resolution_note?: string | null
          resolved_entry_id?: string | null
          station_id?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          work_site_id?: string | null
        }
        Update: {
          attempts?: number
          cost_center?: string | null
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          identifier_cipher?: string | null
          identifier_iv?: string | null
          identifier_masked?: string | null
          legal_entity_id?: string | null
          occurred_at?: string
          punch_type?: string
          queued_at?: string | null
          reason?: string
          resolution_note?: string | null
          resolved_entry_id?: string | null
          station_id?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          work_site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clock_sync_failures_resolved_entry_id_fkey"
            columns: ["resolved_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_sync_failures_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "clock_stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_sync_failures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "clock_sync_failures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clock_sync_failures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "clock_sync_failures_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_balance_txns: {
        Row: {
          created_at: string
          created_by: string | null
          delta_minutes: number
          employee_id: string
          id: string
          reason: string
          reference_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delta_minutes: number
          employee_id: string
          id?: string
          reason: string
          reference_id?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delta_minutes?: number
          employee_id?: string
          id?: string
          reason?: string
          reference_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_balance_txns_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_balances: {
        Row: {
          balance_minutes: number
          created_at: string
          employee_id: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_minutes?: number
          created_at?: string
          employee_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          balance_minutes?: number
          created_at?: string
          employee_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_balances_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          city: string | null
          contact_email: string | null
          contact_person: string | null
          country: string
          created_at: string
          description: string | null
          description_long: string | null
          employee_count: string | null
          founded_year: number | null
          iban: string | null
          id: string
          industry: string | null
          logo_url: string | null
          name: string
          revenue_range: string | null
          status: string
          ticker: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          contact_email?: string | null
          contact_person?: string | null
          country?: string
          created_at?: string
          description?: string | null
          description_long?: string | null
          employee_count?: string | null
          founded_year?: number | null
          iban?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          name: string
          revenue_range?: string | null
          status?: string
          ticker?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          contact_email?: string | null
          contact_person?: string | null
          country?: string
          created_at?: string
          description?: string | null
          description_long?: string | null
          employee_count?: string | null
          founded_year?: number | null
          iban?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          name?: string
          revenue_range?: string | null
          status?: string
          ticker?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      company_documents: {
        Row: {
          company_id: string
          document_type: string | null
          file_name: string
          file_size_bytes: number | null
          file_url: string
          id: string
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          document_type?: string | null
          file_name: string
          file_size_bytes?: number | null
          file_url: string
          id?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          document_type?: string | null
          file_name?: string
          file_size_bytes?: number | null
          file_url?: string
          id?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_requirements: {
        Row: {
          active: boolean
          created_at: string
          document_name: string | null
          document_path: string | null
          establishment_id: string | null
          id: string
          interval_months: number
          last_done: string | null
          next_due: string | null
          note: string | null
          regulation: string | null
          responsible: string | null
          responsible_staff_id: string | null
          store_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          document_name?: string | null
          document_path?: string | null
          establishment_id?: string | null
          id?: string
          interval_months?: number
          last_done?: string | null
          next_due?: string | null
          note?: string | null
          regulation?: string | null
          responsible?: string | null
          responsible_staff_id?: string | null
          store_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          document_name?: string | null
          document_path?: string | null
          establishment_id?: string | null
          id?: string
          interval_months?: number
          last_done?: string | null
          next_due?: string | null
          note?: string | null
          regulation?: string | null
          responsible?: string | null
          responsible_staff_id?: string | null
          store_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_requirements_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_requirements_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_requirements_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_requirements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "compliance_requirements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_requirements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      contact_settings: {
        Row: {
          additional_info: string | null
          address: string | null
          email: string | null
          id: string
          opening_hours: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_info?: string | null
          address?: string | null
          email?: string | null
          id?: string
          opening_hours?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          additional_info?: string | null
          address?: string | null
          email?: string | null
          id?: string
          opening_hours?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      control_points: {
        Row: {
          active: boolean
          category: string
          created_at: string
          establishment_id: string | null
          frequency: string
          id: string
          instrument_id: string | null
          limit_max: number | null
          limit_min: number | null
          location_id: string | null
          map_object_id: string | null
          name: string
          note: string | null
          responsible_role: string | null
          store_id: string | null
          unit: string
          updated_at: string
          zone: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          establishment_id?: string | null
          frequency?: string
          id?: string
          instrument_id?: string | null
          limit_max?: number | null
          limit_min?: number | null
          location_id?: string | null
          map_object_id?: string | null
          name: string
          note?: string | null
          responsible_role?: string | null
          store_id?: string | null
          unit?: string
          updated_at?: string
          zone?: number | null
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          establishment_id?: string | null
          frequency?: string
          id?: string
          instrument_id?: string | null
          limit_max?: number | null
          limit_min?: number | null
          location_id?: string | null
          map_object_id?: string | null
          name?: string
          note?: string | null
          responsible_role?: string | null
          store_id?: string | null
          unit?: string
          updated_at?: string
          zone?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "control_points_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_points_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instruments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_points_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "control_points_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_points_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_points_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "control_points_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_points_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      control_records: {
        Row: {
          comment: string | null
          control_point_id: string
          created_at: string
          deviation_id: string | null
          entered_at: string | null
          entered_by: string | null
          entered_by_name: string | null
          entry_basis: string | null
          id: string
          instrument_id: string | null
          lot_id: string | null
          measured_at: string
          measured_by: string | null
          measured_by_name: string | null
          photo_path: string | null
          status: string
          updated_at: string
          value_bool: boolean | null
          value_numeric: number | null
          value_text: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          control_point_id: string
          created_at?: string
          deviation_id?: string | null
          entered_at?: string | null
          entered_by?: string | null
          entered_by_name?: string | null
          entry_basis?: string | null
          id?: string
          instrument_id?: string | null
          lot_id?: string | null
          measured_at?: string
          measured_by?: string | null
          measured_by_name?: string | null
          photo_path?: string | null
          status?: string
          updated_at?: string
          value_bool?: boolean | null
          value_numeric?: number | null
          value_text?: string | null
        }
        Update: {
          comment?: string | null
          control_point_id?: string
          created_at?: string
          deviation_id?: string | null
          entered_at?: string | null
          entered_by?: string | null
          entered_by_name?: string | null
          entry_basis?: string | null
          id?: string
          instrument_id?: string | null
          lot_id?: string | null
          measured_at?: string
          measured_by?: string | null
          measured_by_name?: string | null
          photo_path?: string | null
          status?: string
          updated_at?: string
          value_bool?: boolean | null
          value_numeric?: number | null
          value_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "control_records_control_point_id_fkey"
            columns: ["control_point_id"]
            isOneToOne: false
            referencedRelation: "control_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_records_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_records_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instruments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "control_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_records_measured_by_fkey"
            columns: ["measured_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "control_records_measured_by_fkey"
            columns: ["measured_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      cooking_records: {
        Row: {
          brine_deviation_id: string | null
          brine_ph: number | null
          brine_status: string | null
          brine_temp_c: number | null
          comment: string | null
          cook_end: string
          cook_start: string
          core_temp_c: number
          created_at: string
          deviation_id: string | null
          id: string
          lot_id: string
          recorded_by: string | null
          status: string
          stock_transformation_id: string | null
          submission_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brine_deviation_id?: string | null
          brine_ph?: number | null
          brine_status?: string | null
          brine_temp_c?: number | null
          comment?: string | null
          cook_end: string
          cook_start: string
          core_temp_c: number
          created_at?: string
          deviation_id?: string | null
          id?: string
          lot_id: string
          recorded_by?: string | null
          status?: string
          stock_transformation_id?: string | null
          submission_id?: string | null
          updated_at?: string
        }
        Update: {
          brine_deviation_id?: string | null
          brine_ph?: number | null
          brine_status?: string | null
          brine_temp_c?: number | null
          comment?: string | null
          cook_end?: string
          cook_start?: string
          core_temp_c?: number
          created_at?: string
          deviation_id?: string | null
          id?: string
          lot_id?: string
          recorded_by?: string | null
          status?: string
          stock_transformation_id?: string | null
          submission_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cooking_records_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooking_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "cooking_records_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooking_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooking_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooking_records_stock_transformation_id_fkey"
            columns: ["stock_transformation_id"]
            isOneToOne: false
            referencedRelation: "stock_transformations"
            referencedColumns: ["id"]
          },
        ]
      }
      currency_settings: {
        Row: {
          id: string
          sek_to_chf: number
          transport_chf_per_kg: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          sek_to_chf?: number
          transport_chf_per_kg?: number
          updated_at?: string
        }
        Update: {
          id?: string
          sek_to_chf?: number
          transport_chf_per_kg?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_exports: {
        Row: {
          created_at: string
          exported_by: string | null
          exported_by_name: string | null
          filters: NonNullable<Json>
          format: string
          id: number
          row_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exported_by?: string | null
          exported_by_name?: string | null
          filters?: NonNullable<Json>
          format: string
          id?: never
          row_count: number
        }
        Update: {
          created_at?: string
          exported_by?: string | null
          exported_by_name?: string | null
          filters?: NonNullable<Json>
          format?: string
          id?: never
          row_count?: number
        }
        Relationships: []
      }
      customer_order_events: {
        Row: {
          created_at: string
          customer_order_id: string
          description: string | null
          event_type: string
          id: string
          new_value: Json | null
          old_value: Json | null
          performed_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_order_id: string
          description?: string | null
          event_type: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
        }
        Update: {
          created_at?: string
          customer_order_id?: string
          description?: string | null
          event_type?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_order_events_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_order_lines: {
        Row: {
          cost_at_order: number | null
          cost_source_at_order: string | null
          created_at: string
          customer_order_id: string
          estimated_price_per_unit: number | null
          free_text_name: string | null
          id: string
          is_free_text: boolean
          line_total: number | null
          locked_from_scaling: boolean
          movement_id: string | null
          needs_product_match: boolean
          note: string | null
          original_product_id: string | null
          pack_status: string
          packed_at: string | null
          packed_by: string | null
          paid_quantity: number | null
          portion_per_guest: number | null
          price_locked: boolean
          price_override_by: string | null
          price_override_reason: string | null
          price_per_unit: number | null
          product_id: string | null
          quantity_ordered: number
          quantity_packed: number | null
          reservation_status: string
          reserved_lot_id: string | null
          reserved_quantity: number
          shopify_line_id: string | null
          shopify_sku: string | null
          shopify_title: string | null
          sort_order: number
          substitution_approved: boolean
          substitution_note: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_at_order?: number | null
          cost_source_at_order?: string | null
          created_at?: string
          customer_order_id: string
          estimated_price_per_unit?: number | null
          free_text_name?: string | null
          id?: string
          is_free_text?: boolean
          line_total?: number | null
          locked_from_scaling?: boolean
          movement_id?: string | null
          needs_product_match?: boolean
          note?: string | null
          original_product_id?: string | null
          pack_status?: string
          packed_at?: string | null
          packed_by?: string | null
          paid_quantity?: number | null
          portion_per_guest?: number | null
          price_locked?: boolean
          price_override_by?: string | null
          price_override_reason?: string | null
          price_per_unit?: number | null
          product_id?: string | null
          quantity_ordered: number
          quantity_packed?: number | null
          reservation_status?: string
          reserved_lot_id?: string | null
          reserved_quantity?: number
          shopify_line_id?: string | null
          shopify_sku?: string | null
          shopify_title?: string | null
          sort_order?: number
          substitution_approved?: boolean
          substitution_note?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          cost_at_order?: number | null
          cost_source_at_order?: string | null
          created_at?: string
          customer_order_id?: string
          estimated_price_per_unit?: number | null
          free_text_name?: string | null
          id?: string
          is_free_text?: boolean
          line_total?: number | null
          locked_from_scaling?: boolean
          movement_id?: string | null
          needs_product_match?: boolean
          note?: string | null
          original_product_id?: string | null
          pack_status?: string
          packed_at?: string | null
          packed_by?: string | null
          paid_quantity?: number | null
          portion_per_guest?: number | null
          price_locked?: boolean
          price_override_by?: string | null
          price_override_reason?: string | null
          price_per_unit?: number | null
          product_id?: string | null
          quantity_ordered?: number
          quantity_packed?: number | null
          reservation_status?: string
          reserved_lot_id?: string | null
          reserved_quantity?: number
          shopify_line_id?: string | null
          shopify_sku?: string | null
          shopify_title?: string | null
          sort_order?: number
          substitution_approved?: boolean
          substitution_note?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_order_lines_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["fix_movement_id"]
          },
          {
            foreignKeyName: "customer_order_lines_original_product_id_fkey"
            columns: ["original_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_original_product_id_fkey"
            columns: ["original_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_packed_by_fkey"
            columns: ["packed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_packed_by_fkey"
            columns: ["packed_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_lines_reserved_lot_id_fkey"
            columns: ["reserved_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "customer_order_lines_reserved_lot_id_fkey"
            columns: ["reserved_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_order_transfers: {
        Row: {
          decided_at: string | null
          decided_by: string | null
          decided_by_name: string | null
          decision_reason: string | null
          from_store_id: string
          id: string
          message: string | null
          order_id: string
          requested_at: string
          requested_by: string | null
          requested_by_name: string | null
          status: string
          to_store_id: string
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          decided_by?: string | null
          decided_by_name?: string | null
          decision_reason?: string | null
          from_store_id: string
          id?: string
          message?: string | null
          order_id: string
          requested_at?: string
          requested_by?: string | null
          requested_by_name?: string | null
          status?: string
          to_store_id: string
        }
        Update: {
          decided_at?: string | null
          decided_by?: string | null
          decided_by_name?: string | null
          decision_reason?: string | null
          from_store_id?: string
          id?: string
          message?: string | null
          order_id?: string
          requested_at?: string
          requested_by?: string | null
          requested_by_name?: string | null
          status?: string
          to_store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_order_transfers_from_store_id_fkey"
            columns: ["from_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customer_order_transfers_from_store_id_fkey"
            columns: ["from_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_transfers_from_store_id_fkey"
            columns: ["from_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customer_order_transfers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_transfers_to_store_id_fkey"
            columns: ["to_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customer_order_transfers_to_store_id_fkey"
            columns: ["to_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_order_transfers_to_store_id_fkey"
            columns: ["to_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      customer_orders: {
        Row: {
          allergy_note: string | null
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          booked_by_staff_id: string | null
          cancelled_at: string | null
          cancelled_reason: string | null
          cancelled_source: string | null
          cancelled_was_packed: boolean
          category: string
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string | null
          customer_name_snapshot: string | null
          customer_phone_snapshot: string | null
          deleted_reason: string | null
          delivery_city: string | null
          delivery_postal_code: string | null
          delivery_run_at: string | null
          delivery_run_note: string | null
          delivery_street: string | null
          dispatched_at: string | null
          estimated_total: number
          excluded_allergens: string[]
          fx_rate_at: string | null
          fx_rate_to_sek: number | null
          guest_count: number | null
          handed_over_at: string | null
          id: string
          internal_transfer_id: string | null
          is_web_order: boolean
          needs_approval: boolean
          no_show_at: string | null
          no_show_by: string | null
          note: string | null
          order_number: string
          order_type: string
          original_store_id: string | null
          pack_status: string
          packed_at: string | null
          packed_by_name: string | null
          packed_by_staff_id: string | null
          packing_started_at: string | null
          paid_at: string | null
          paid_by: string | null
          paid_total: number | null
          phone_verified_at: string | null
          price_locked: boolean
          received_by: string | null
          received_by_name: string | null
          received_by_staff_id: string | null
          shopify_order_id: string | null
          shopify_order_number: string | null
          source: string
          status: string
          store_id: string
          total_incl_vat: number
          updated_at: string
          updated_by: string | null
          wanted_date: string
          wanted_time: string | null
          wanted_time_window: string | null
          web_delivery_method: string | null
          web_paid: boolean
        }
        ComputedFields: never
        Insert: {
          allergy_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          booked_by_staff_id?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          cancelled_source?: string | null
          cancelled_was_packed?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          customer_name_snapshot?: string | null
          customer_phone_snapshot?: string | null
          deleted_reason?: string | null
          delivery_city?: string | null
          delivery_postal_code?: string | null
          delivery_run_at?: string | null
          delivery_run_note?: string | null
          delivery_street?: string | null
          dispatched_at?: string | null
          estimated_total?: number
          excluded_allergens?: string[]
          fx_rate_at?: string | null
          fx_rate_to_sek?: number | null
          guest_count?: number | null
          handed_over_at?: string | null
          id?: string
          internal_transfer_id?: string | null
          is_web_order?: boolean
          needs_approval?: boolean
          no_show_at?: string | null
          no_show_by?: string | null
          note?: string | null
          order_number: string
          order_type?: string
          original_store_id?: string | null
          pack_status?: string
          packed_at?: string | null
          packed_by_name?: string | null
          packed_by_staff_id?: string | null
          packing_started_at?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_total?: number | null
          phone_verified_at?: string | null
          price_locked?: boolean
          received_by?: string | null
          received_by_name?: string | null
          received_by_staff_id?: string | null
          shopify_order_id?: string | null
          shopify_order_number?: string | null
          source?: string
          status?: string
          store_id: string
          total_incl_vat?: number
          updated_at?: string
          updated_by?: string | null
          wanted_date: string
          wanted_time?: string | null
          wanted_time_window?: string | null
          web_delivery_method?: string | null
          web_paid?: boolean
        }
        Update: {
          allergy_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          booked_by_staff_id?: string | null
          cancelled_at?: string | null
          cancelled_reason?: string | null
          cancelled_source?: string | null
          cancelled_was_packed?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          customer_name_snapshot?: string | null
          customer_phone_snapshot?: string | null
          deleted_reason?: string | null
          delivery_city?: string | null
          delivery_postal_code?: string | null
          delivery_run_at?: string | null
          delivery_run_note?: string | null
          delivery_street?: string | null
          dispatched_at?: string | null
          estimated_total?: number
          excluded_allergens?: string[]
          fx_rate_at?: string | null
          fx_rate_to_sek?: number | null
          guest_count?: number | null
          handed_over_at?: string | null
          id?: string
          internal_transfer_id?: string | null
          is_web_order?: boolean
          needs_approval?: boolean
          no_show_at?: string | null
          no_show_by?: string | null
          note?: string | null
          order_number?: string
          order_type?: string
          original_store_id?: string | null
          pack_status?: string
          packed_at?: string | null
          packed_by_name?: string | null
          packed_by_staff_id?: string | null
          packing_started_at?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_total?: number | null
          phone_verified_at?: string | null
          price_locked?: boolean
          received_by?: string | null
          received_by_name?: string | null
          received_by_staff_id?: string | null
          shopify_order_id?: string | null
          shopify_order_number?: string | null
          source?: string
          status?: string
          store_id?: string
          total_incl_vat?: number
          updated_at?: string
          updated_by?: string | null
          wanted_date?: string
          wanted_time?: string | null
          wanted_time_window?: string | null
          web_delivery_method?: string | null
          web_paid?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "customer_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers_retail"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_packed_by_staff_id_fkey"
            columns: ["packed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_packed_by_staff_id_fkey"
            columns: ["packed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_received_by_staff_id_fkey"
            columns: ["received_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_received_by_staff_id_fkey"
            columns: ["received_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customer_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      customer_product_matches: {
        Row: {
          confirmed_by: string | null
          confirmed_by_name: string | null
          created_at: string
          id: string
          match_key: string
          product_id: string
          source_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed_by?: string | null
          confirmed_by_name?: string | null
          created_at?: string
          id?: string
          match_key: string
          product_id: string
          source_name: string
          updated_at?: string
        }
        Update: {
          confirmed_by?: string | null
          confirmed_by_name?: string | null
          created_at?: string
          id?: string
          match_key?: string
          product_id?: string
          source_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_product_matches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_product_matches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_retail_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          created_by_name: string | null
          customer_id: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_retail_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers_retail"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_retail_preferences: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          created_by_name: string | null
          customer_id: string
          id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id: string
          id?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string
          id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_retail_preferences_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers_retail"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          address2: string | null
          city: string | null
          contact_person: string | null
          country_code: string | null
          created_at: string | null
          currency: string | null
          delivery_address1: string | null
          delivery_city: string | null
          delivery_country_code: string | null
          delivery_name: string | null
          delivery_zip_code: string | null
          email: string | null
          id: string
          is_active: boolean
          legal_entity_code: string | null
          name: string
          notes: string | null
          org_number: string | null
          phone: string | null
          requires_identification_mark: boolean
          source: string | null
          store_id: string | null
          terms_of_payment: string | null
          vat_number: string | null
          vat_type: string | null
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          address2?: string | null
          city?: string | null
          contact_person?: string | null
          country_code?: string | null
          created_at?: string | null
          currency?: string | null
          delivery_address1?: string | null
          delivery_city?: string | null
          delivery_country_code?: string | null
          delivery_name?: string | null
          delivery_zip_code?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          legal_entity_code?: string | null
          name: string
          notes?: string | null
          org_number?: string | null
          phone?: string | null
          requires_identification_mark?: boolean
          source?: string | null
          store_id?: string | null
          terms_of_payment?: string | null
          vat_number?: string | null
          vat_type?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          address2?: string | null
          city?: string | null
          contact_person?: string | null
          country_code?: string | null
          created_at?: string | null
          currency?: string | null
          delivery_address1?: string | null
          delivery_city?: string | null
          delivery_country_code?: string | null
          delivery_name?: string | null
          delivery_zip_code?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          legal_entity_code?: string | null
          name?: string
          notes?: string | null
          org_number?: string | null
          phone?: string | null
          requires_identification_mark?: boolean
          source?: string | null
          store_id?: string | null
          terms_of_payment?: string | null
          vat_number?: string | null
          vat_type?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      customers_retail: {
        Row: {
          anonymized_at: string | null
          avatar_url: string | null
          avg_purchase_90d: number | null
          booking_block_reason: string | null
          booking_blocked: boolean
          booking_blocked_at: string | null
          booking_blocked_by: string | null
          city: string | null
          company_name: string | null
          consent_at: string | null
          consent_email: boolean
          consent_source: string | null
          consent_whatsapp: boolean
          contact_reference: string | null
          created_at: string
          created_by: string | null
          customer_no: number | null
          email: string | null
          email_normalized: string | null
          excluded_allergens: string[]
          first_name: string | null
          home_store_id: string | null
          id: string
          internal_store_id: string | null
          is_company: boolean
          last_name: string | null
          legal_entity_id: string | null
          name: string
          name_review_needed: boolean
          nickname: string | null
          no_show_count: number
          note: string | null
          org_number: string | null
          phone: string | null
          phone_normalized: string | null
          postal_code: string | null
          purchases_90d: number | null
          requires_identification_mark: boolean
          segment: string | null
          segment_updated_at: string | null
          shopify_customer_id: string | null
          source: string | null
          store_id: string | null
          street: string | null
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          avatar_url?: string | null
          avg_purchase_90d?: number | null
          booking_block_reason?: string | null
          booking_blocked?: boolean
          booking_blocked_at?: string | null
          booking_blocked_by?: string | null
          city?: string | null
          company_name?: string | null
          consent_at?: string | null
          consent_email?: boolean
          consent_source?: string | null
          consent_whatsapp?: boolean
          contact_reference?: string | null
          created_at?: string
          created_by?: string | null
          customer_no?: number | null
          email?: string | null
          email_normalized?: string | null
          excluded_allergens?: string[]
          first_name?: string | null
          home_store_id?: string | null
          id?: string
          internal_store_id?: string | null
          is_company?: boolean
          last_name?: string | null
          legal_entity_id?: string | null
          name: string
          name_review_needed?: boolean
          nickname?: string | null
          no_show_count?: number
          note?: string | null
          org_number?: string | null
          phone?: string | null
          phone_normalized?: string | null
          postal_code?: string | null
          purchases_90d?: number | null
          requires_identification_mark?: boolean
          segment?: string | null
          segment_updated_at?: string | null
          shopify_customer_id?: string | null
          source?: string | null
          store_id?: string | null
          street?: string | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          avatar_url?: string | null
          avg_purchase_90d?: number | null
          booking_block_reason?: string | null
          booking_blocked?: boolean
          booking_blocked_at?: string | null
          booking_blocked_by?: string | null
          city?: string | null
          company_name?: string | null
          consent_at?: string | null
          consent_email?: boolean
          consent_source?: string | null
          consent_whatsapp?: boolean
          contact_reference?: string | null
          created_at?: string
          created_by?: string | null
          customer_no?: number | null
          email?: string | null
          email_normalized?: string | null
          excluded_allergens?: string[]
          first_name?: string | null
          home_store_id?: string | null
          id?: string
          internal_store_id?: string | null
          is_company?: boolean
          last_name?: string | null
          legal_entity_id?: string | null
          name?: string
          name_review_needed?: boolean
          nickname?: string | null
          no_show_count?: number
          note?: string | null
          org_number?: string | null
          phone?: string | null
          phone_normalized?: string | null
          postal_code?: string | null
          purchases_90d?: number | null
          requires_identification_mark?: boolean
          segment?: string | null
          segment_updated_at?: string | null
          shopify_customer_id?: string | null
          source?: string | null
          store_id?: string | null
          street?: string | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_retail_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_retail_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_retail_home_store_id_fkey"
            columns: ["home_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_retail_home_store_id_fkey"
            columns: ["home_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_retail_home_store_id_fkey"
            columns: ["home_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_retail_internal_store_id_fkey"
            columns: ["internal_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_retail_internal_store_id_fkey"
            columns: ["internal_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_retail_internal_store_id_fkey"
            columns: ["internal_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_retail_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "customers_retail_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_retail_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      cut_model_splits: {
        Row: {
          created_at: string
          cut_model: string
          detail_form: string
          detail_name: string | null
          id: string
          is_optional: boolean
          margin_weight: number
          pct_of_fillet: number
          role: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cut_model: string
          detail_form: string
          detail_name?: string | null
          id?: string
          is_optional?: boolean
          margin_weight?: number
          pct_of_fillet?: number
          role?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          cut_model?: string
          detail_form?: string
          detail_name?: string | null
          id?: string
          is_optional?: boolean
          margin_weight?: number
          pct_of_fillet?: number
          role?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      cut_splits: {
        Row: {
          created_at: string
          detail_form: string
          id: string
          is_estimate: boolean
          is_optional: boolean
          margin_weight: number
          pct_of_fillet: number
          role: string
          sort_order: number
          species_group: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail_form: string
          id?: string
          is_estimate?: boolean
          is_optional?: boolean
          margin_weight?: number
          pct_of_fillet: number
          role?: string
          sort_order?: number
          species_group: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          detail_form?: string
          id?: string
          is_estimate?: boolean
          is_optional?: boolean
          margin_weight?: number
          pct_of_fillet?: number
          role?: string
          sort_order?: number
          species_group?: string
          updated_at?: string
        }
        Relationships: []
      }
      dagsavslut_kvitteringar: {
        Row: {
          created_at: string
          dag: string
          id: string
          note: string | null
          staff_id: string | null
          staff_name: string | null
          store_id: string
          vad: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dag: string
          id?: string
          note?: string | null
          staff_id?: string | null
          staff_name?: string | null
          store_id: string
          vad: string
        }
        Update: {
          created_at?: string
          dag?: string
          id?: string
          note?: string | null
          staff_id?: string | null
          staff_name?: string | null
          store_id?: string
          vad?: string
        }
        Relationships: [
          {
            foreignKeyName: "dagsavslut_kvitteringar_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dagsavslut_kvitteringar_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dagsavslut_kvitteringar_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "dagsavslut_kvitteringar_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dagsavslut_kvitteringar_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      daily_report_edits: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          report_date: string
          report_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          report_date: string
          report_id: string
          store_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          report_date?: string
          report_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_report_edits_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reports: {
        Row: {
          comment: string | null
          created_at: string
          created_by: string | null
          currency: string | null
          gross_sales: number | null
          id: string
          largest_sale: number | null
          net_sales: number | null
          pos_chargebacks_minor: number
          pos_gross_sales: number | null
          pos_largest_sale: number | null
          pos_net_sales: number | null
          pos_payments: NonNullable<Json>
          pos_receipt_count: number | null
          pos_snapshot_at: string | null
          pos_source: string | null
          pos_vat_breakdown: NonNullable<Json>
          receipt_count: number | null
          report_date: string
          staff_entries: NonNullable<Json>
          staff_notes: string | null
          store_id: string
          updated_at: string
          vat_rate: number | null
          waste_items: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string | null
          gross_sales?: number | null
          id?: string
          largest_sale?: number | null
          net_sales?: number | null
          pos_chargebacks_minor?: number
          pos_gross_sales?: number | null
          pos_largest_sale?: number | null
          pos_net_sales?: number | null
          pos_payments?: NonNullable<Json>
          pos_receipt_count?: number | null
          pos_snapshot_at?: string | null
          pos_source?: string | null
          pos_vat_breakdown?: NonNullable<Json>
          receipt_count?: number | null
          report_date: string
          staff_entries?: NonNullable<Json>
          staff_notes?: string | null
          store_id: string
          updated_at?: string
          vat_rate?: number | null
          waste_items?: NonNullable<Json>
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string | null
          gross_sales?: number | null
          id?: string
          largest_sale?: number | null
          net_sales?: number | null
          pos_chargebacks_minor?: number
          pos_gross_sales?: number | null
          pos_largest_sale?: number | null
          pos_net_sales?: number | null
          pos_payments?: NonNullable<Json>
          pos_receipt_count?: number | null
          pos_snapshot_at?: string | null
          pos_source?: string | null
          pos_vat_breakdown?: NonNullable<Json>
          receipt_count?: number | null
          report_date?: string
          staff_entries?: NonNullable<Json>
          staff_notes?: string | null
          store_id?: string
          updated_at?: string
          vat_rate?: number | null
          waste_items?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "daily_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "daily_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      daily_stock_sheet_lines: {
        Row: {
          category: string | null
          checked: boolean
          cost_price: number
          counted_qty_kg: number | null
          created_at: string
          diff_kg: number | null
          diff_reason: string | null
          diff_value: number | null
          id: string
          note: string | null
          opening_qty_kg: number
          other_qty_kg: number
          product_id: string | null
          product_name: string
          received_qty_kg: number
          sheet_id: string
          sku: string | null
          sold_qty_kg: number | null
          sort_order: number
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          checked?: boolean
          cost_price?: number
          counted_qty_kg?: number | null
          created_at?: string
          diff_kg?: number | null
          diff_reason?: string | null
          diff_value?: number | null
          id?: string
          note?: string | null
          opening_qty_kg?: number
          other_qty_kg?: number
          product_id?: string | null
          product_name: string
          received_qty_kg?: number
          sheet_id: string
          sku?: string | null
          sold_qty_kg?: number | null
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          checked?: boolean
          cost_price?: number
          counted_qty_kg?: number | null
          created_at?: string
          diff_kg?: number | null
          diff_reason?: string | null
          diff_value?: number | null
          id?: string
          note?: string | null
          opening_qty_kg?: number
          other_qty_kg?: number
          product_id?: string | null
          product_name?: string
          received_qty_kg?: number
          sheet_id?: string
          sku?: string | null
          sold_qty_kg?: number | null
          sort_order?: number
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_stock_sheet_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_stock_sheet_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_stock_sheet_lines_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "daily_stock_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_stock_sheets: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closing_value: number
          counted_total_kg: number
          created_at: string
          diff_total_kg: number
          diff_total_value: number
          id: string
          line_count: number
          location_id: string | null
          location_name: string | null
          mode: string
          notes: string | null
          opened_by: string | null
          opening_total_kg: number
          other_total_kg: number
          received_total_kg: number
          sheet_date: string
          sold_total_kg: number
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closing_value?: number
          counted_total_kg?: number
          created_at?: string
          diff_total_kg?: number
          diff_total_value?: number
          id?: string
          line_count?: number
          location_id?: string | null
          location_name?: string | null
          mode?: string
          notes?: string | null
          opened_by?: string | null
          opening_total_kg?: number
          other_total_kg?: number
          received_total_kg?: number
          sheet_date?: string
          sold_total_kg?: number
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closing_value?: number
          counted_total_kg?: number
          created_at?: string
          diff_total_kg?: number
          diff_total_value?: number
          id?: string
          line_count?: number
          location_id?: string | null
          location_name?: string | null
          mode?: string
          notes?: string | null
          opened_by?: string | null
          opening_total_kg?: number
          other_total_kg?: number
          received_total_kg?: number
          sheet_date?: string
          sold_total_kg?: number
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_stock_sheets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "daily_stock_sheets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_stock_sheets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "daily_stock_sheets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_stock_sheets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      deleted_stock_log: {
        Row: {
          deleted_at: string
          deleted_by: string | null
          id: string
          location_id: string
          product_id: string
          quantity: number
          reason: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          location_id: string
          product_id: string
          quantity?: number
          reason: string
        }
        Update: {
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          location_id?: string
          product_id?: string
          quantity?: number
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "deleted_stock_log_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "deleted_stock_log_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deleted_stock_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deleted_stock_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_note_lines: {
        Row: {
          delivery_note_id: string
          id: string
          product_id: string
          quantity: number
          total: number | null
          wholesale_price: number
        }
        ComputedFields: never
        Insert: {
          delivery_note_id: string
          id?: string
          product_id: string
          quantity: number
          total?: never
          wholesale_price: number
        }
        Update: {
          delivery_note_id?: string
          id?: string
          product_id?: string
          quantity?: number
          total?: never
          wholesale_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "delivery_note_lines_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_note_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_note_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_notes: {
        Row: {
          created_at: string | null
          created_by: string | null
          created_date: string
          delivery_date: string
          id: string
          note_number: string
          notes: string | null
          status: string
          store_id: string
          total_amount: number | null
          total_weight: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          created_date?: string
          delivery_date: string
          id?: string
          note_number: string
          notes?: string | null
          status?: string
          store_id: string
          total_amount?: number | null
          total_weight?: number | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          created_date?: string
          delivery_date?: string
          id?: string
          note_number?: string
          notes?: string | null
          status?: string
          store_id?: string
          total_amount?: number | null
          total_weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "delivery_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      delivery_receiving_reports: {
        Row: {
          id: string
          notes: string | null
          order_line_id: string
          quantity_received: number | null
          report_type: string | null
          reported_at: string
          reported_by: string | null
          shop_order_id: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notes?: string | null
          order_line_id: string
          quantity_received?: number | null
          report_type?: string | null
          reported_at?: string
          reported_by?: string | null
          shop_order_id: string
          status?: string
          store_id: string
        }
        Update: {
          id?: string
          notes?: string | null
          order_line_id?: string
          quantity_received?: number | null
          report_type?: string | null
          reported_at?: string
          reported_by?: string | null
          shop_order_id?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_receiving_reports_order_line_id_fkey"
            columns: ["order_line_id"]
            isOneToOne: false
            referencedRelation: "shop_order_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_receiving_reports_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_receiving_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "delivery_receiving_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_receiving_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      detail_price_applications: {
        Row: {
          applied_by: string | null
          applied_price: number
          avg_cost_per_kg: number | null
          created_at: string
          detail_form: string
          id: string
          manual_override: boolean
          price_list: string
          product_id: string | null
          production_order_id: string | null
          reference_price: number | null
          scale_factor: number | null
          species_group: string
          updated_at: string
          yield_pct: number | null
        }
        ComputedFields: never
        Insert: {
          applied_by?: string | null
          applied_price: number
          avg_cost_per_kg?: number | null
          created_at?: string
          detail_form: string
          id?: string
          manual_override?: boolean
          price_list: string
          product_id?: string | null
          production_order_id?: string | null
          reference_price?: number | null
          scale_factor?: number | null
          species_group: string
          updated_at?: string
          yield_pct?: number | null
        }
        Update: {
          applied_by?: string | null
          applied_price?: number
          avg_cost_per_kg?: number | null
          created_at?: string
          detail_form?: string
          id?: string
          manual_override?: boolean
          price_list?: string
          product_id?: string | null
          production_order_id?: string | null
          reference_price?: number | null
          scale_factor?: number | null
          species_group?: string
          updated_at?: string
          yield_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "detail_price_applications_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detail_price_applications_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      detail_prices: {
        Row: {
          created_at: string
          cut_form: string | null
          detail_form: string
          id: string
          last_set_price: number
          legal_entity_id: string | null
          price_incl_vat: number | null
          price_list: string
          reference_cost_per_kg: number | null
          role: string | null
          species_group: string
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cut_form?: string | null
          detail_form: string
          id?: string
          last_set_price?: number
          legal_entity_id?: string | null
          price_incl_vat?: number | null
          price_list?: string
          reference_cost_per_kg?: number | null
          role?: string | null
          species_group: string
          updated_at?: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          cut_form?: string | null
          detail_form?: string
          id?: string
          last_set_price?: number
          legal_entity_id?: string | null
          price_incl_vat?: number | null
          price_list?: string
          reference_cost_per_kg?: number | null
          role?: string | null
          species_group?: string
          updated_at?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "detail_prices_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      deviations: {
        Row: {
          actions_filled_at: string | null
          actions_filled_by: string | null
          actions_filled_by_name: string | null
          closed_at: string | null
          closed_by: string | null
          corrective_action: string | null
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          establishment_id: string | null
          held_lot_id: string | null
          id: string
          immediate_action: string | null
          responsible: string | null
          responsible_staff_id: string | null
          root_cause: string | null
          source: string
          source_id: string | null
          store_id: string | null
          title: string | null
          updated_at: string
          verification: string | null
        }
        ComputedFields: never
        Insert: {
          actions_filled_at?: string | null
          actions_filled_by?: string | null
          actions_filled_by_name?: string | null
          closed_at?: string | null
          closed_by?: string | null
          corrective_action?: string | null
          created_at?: string
          created_by?: string | null
          description: string
          due_date?: string | null
          establishment_id?: string | null
          held_lot_id?: string | null
          id?: string
          immediate_action?: string | null
          responsible?: string | null
          responsible_staff_id?: string | null
          root_cause?: string | null
          source?: string
          source_id?: string | null
          store_id?: string | null
          title?: string | null
          updated_at?: string
          verification?: string | null
        }
        Update: {
          actions_filled_at?: string | null
          actions_filled_by?: string | null
          actions_filled_by_name?: string | null
          closed_at?: string | null
          closed_by?: string | null
          corrective_action?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          establishment_id?: string | null
          held_lot_id?: string | null
          id?: string
          immediate_action?: string | null
          responsible?: string | null
          responsible_staff_id?: string | null
          root_cause?: string | null
          source?: string
          source_id?: string | null
          store_id?: string | null
          title?: string | null
          updated_at?: string
          verification?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deviations_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_held_lot_id_fkey"
            columns: ["held_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "deviations_held_lot_id_fkey"
            columns: ["held_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_responsible_staff_id_fkey"
            columns: ["responsible_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "deviations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deviations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      employee_competencies: {
        Row: {
          competency: string
          created_at: string
          employee_id: string
          id: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          competency: string
          created_at?: string
          employee_id: string
          id?: string
          note?: string | null
        }
        Update: {
          competency?: string
          created_at?: string
          employee_id?: string
          id?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_competencies_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_day_flags: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          comment: string
          created_at: string
          created_by: string | null
          date: string
          employee_id: string
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          comment: string
          created_at?: string
          created_by?: string | null
          date: string
          employee_id: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          comment?: string
          created_at?: string
          created_by?: string | null
          date?: string
          employee_id?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      employee_documents: {
        Row: {
          created_at: string
          doc_type: string
          employee_id: string
          employment_id: string | null
          expires_at: string | null
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          signature_status: string
          signed_at: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type?: string
          employee_id: string
          employment_id?: string | null
          expires_at?: string | null
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          signature_status?: string
          signed_at?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          doc_type?: string
          employee_id?: string
          employment_id?: string | null
          expires_at?: string | null
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          signature_status?: string
          signed_at?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_documents_employment_id_fkey"
            columns: ["employment_id"]
            isOneToOne: false
            referencedRelation: "employments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_fixed_start_rules: {
        Row: {
          active: boolean
          created_at: string
          employee_id: string
          id: string
          note: string | null
          start_time: string
          valid_from: string
          valid_to: string | null
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          employee_id: string
          id?: string
          note?: string | null
          start_time: string
          valid_from: string
          valid_to?: string | null
          weekdays: number[]
        }
        Update: {
          active?: boolean
          created_at?: string
          employee_id?: string
          id?: string
          note?: string | null
          start_time?: string
          valid_from?: string
          valid_to?: string | null
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "employee_fixed_start_rules_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_sick_protection: {
        Row: {
          employee_id: string
          kind: string
          note: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          employee_id: string
          kind: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          employee_id?: string
          kind?: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_sick_protection_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          address_street: string | null
          alt_clock_identifier: string | null
          birth_date: string | null
          city: string | null
          country: string | null
          created_at: string
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relation: string | null
          first_name: string
          id: string
          is_active: boolean
          is_test: boolean
          last_name: string
          notes: string | null
          phone: string | null
          pk_staff_id: string | null
          pnr_encrypted: string | null
          pnr_encryption_year: number | null
          pnr_hash: string | null
          pnr_last4: string | null
          pnr_masked: string | null
          postal_code: string | null
          profile_image_url: string | null
          staff_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_street?: string | null
          alt_clock_identifier?: string | null
          birth_date?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          first_name: string
          id?: string
          is_active?: boolean
          is_test?: boolean
          last_name: string
          notes?: string | null
          phone?: string | null
          pk_staff_id?: string | null
          pnr_encrypted?: string | null
          pnr_encryption_year?: number | null
          pnr_hash?: string | null
          pnr_last4?: string | null
          pnr_masked?: string | null
          postal_code?: string | null
          profile_image_url?: string | null
          staff_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address_street?: string | null
          alt_clock_identifier?: string | null
          birth_date?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          first_name?: string
          id?: string
          is_active?: boolean
          is_test?: boolean
          last_name?: string
          notes?: string | null
          phone?: string | null
          pk_staff_id?: string | null
          pnr_encrypted?: string | null
          pnr_encryption_year?: number | null
          pnr_hash?: string | null
          pnr_last4?: string | null
          pnr_masked?: string | null
          postal_code?: string | null
          profile_image_url?: string | null
          staff_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: true
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: true
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_contribution_rules: {
        Row: {
          active: boolean
          birth_year_from: number | null
          birth_year_to: number | null
          contribution_rate: number
          created_at: string
          growth_support_note: string | null
          id: string
          legal_entity_id: string | null
          pension_rate: number | null
          rule_name: string
          salary_cap: number | null
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          birth_year_from?: number | null
          birth_year_to?: number | null
          contribution_rate: number
          created_at?: string
          growth_support_note?: string | null
          id?: string
          legal_entity_id?: string | null
          pension_rate?: number | null
          rule_name: string
          salary_cap?: number | null
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          active?: boolean
          birth_year_from?: number | null
          birth_year_to?: number | null
          contribution_rate?: number
          created_at?: string
          growth_support_note?: string | null
          id?: string
          legal_entity_id?: string | null
          pension_rate?: number | null
          rule_name?: string
          salary_cap?: number | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      employment_contract_templates: {
        Row: {
          active: boolean
          created_at: string
          id: string
          legal_entity_id: string | null
          name: string
          sections: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          legal_entity_id?: string | null
          name: string
          sections?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          legal_entity_id?: string | null
          name?: string
          sections?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      employment_contracts: {
        Row: {
          created_at: string
          created_by: string | null
          employee_id: string
          employment_id: string | null
          error: string | null
          id: string
          pdf_path: string | null
          scrive_document_id: string | null
          sections: NonNullable<Json>
          sent_at: string | null
          signatories: NonNullable<Json>
          signed_at: string | null
          signed_pdf_path: string | null
          status: string
          template_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_id: string
          employment_id?: string | null
          error?: string | null
          id?: string
          pdf_path?: string | null
          scrive_document_id?: string | null
          sections?: NonNullable<Json>
          sent_at?: string | null
          signatories?: NonNullable<Json>
          signed_at?: string | null
          signed_pdf_path?: string | null
          status?: string
          template_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_id?: string
          employment_id?: string | null
          error?: string | null
          id?: string
          pdf_path?: string | null
          scrive_document_id?: string | null
          sections?: NonNullable<Json>
          sent_at?: string | null
          signatories?: NonNullable<Json>
          signed_at?: string | null
          signed_pdf_path?: string | null
          status?: string
          template_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employment_contracts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_employment_id_fkey"
            columns: ["employment_id"]
            isOneToOne: false
            referencedRelation: "employments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employment_contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "employment_contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      employment_wages: {
        Row: {
          created_at: string
          created_by: string | null
          employment_id: string
          first_day: string
          hourly_rate: number | null
          id: string
          monthly_salary: number | null
          note: string | null
          pay_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employment_id: string
          first_day: string
          hourly_rate?: number | null
          id?: string
          monthly_salary?: number | null
          note?: string | null
          pay_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employment_id?: string
          first_day?: string
          hourly_rate?: number | null
          id?: string
          monthly_salary?: number | null
          note?: string | null
          pay_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employment_wages_employment_id_fkey"
            columns: ["employment_id"]
            isOneToOne: false
            referencedRelation: "employments"
            referencedColumns: ["id"]
          },
        ]
      }
      employments: {
        Row: {
          agreement_area: string
          bexio_employee_id: string | null
          ch_notes: string | null
          conversion_date: string | null
          cost_center: string | null
          country_code: string
          created_at: string
          employee_id: string
          employment_number: string | null
          employment_rate: number
          end_date: string | null
          form: string
          fortnox_employee_id: string | null
          hourly_rate: number | null
          id: string
          is_active: boolean
          job_title: string | null
          legal_entity_id: string | null
          monthly_salary: number | null
          notes: string | null
          ob_100: boolean
          ob_50: boolean
          ob_70: boolean
          ob_source: string | null
          overtime_as_comp: boolean
          pay_type: string
          pension_lf: boolean
          probation_end_date: string | null
          start_date: string | null
          store_id: string | null
          tax_adjustment: number | null
          tax_column: number | null
          tax_table: number | null
          tax_type: string | null
          updated_at: string
          vacation_days: number
          vacation_rule: string
          vacation_supplement_pct: number
        }
        ComputedFields: never
        Insert: {
          agreement_area?: string
          bexio_employee_id?: string | null
          ch_notes?: string | null
          conversion_date?: string | null
          cost_center?: string | null
          country_code?: string
          created_at?: string
          employee_id: string
          employment_number?: string | null
          employment_rate?: number
          end_date?: string | null
          form?: string
          fortnox_employee_id?: string | null
          hourly_rate?: number | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          legal_entity_id?: string | null
          monthly_salary?: number | null
          notes?: string | null
          ob_100?: boolean
          ob_50?: boolean
          ob_70?: boolean
          ob_source?: string | null
          overtime_as_comp?: boolean
          pay_type?: string
          pension_lf?: boolean
          probation_end_date?: string | null
          start_date?: string | null
          store_id?: string | null
          tax_adjustment?: number | null
          tax_column?: number | null
          tax_table?: number | null
          tax_type?: string | null
          updated_at?: string
          vacation_days?: number
          vacation_rule?: string
          vacation_supplement_pct?: number
        }
        Update: {
          agreement_area?: string
          bexio_employee_id?: string | null
          ch_notes?: string | null
          conversion_date?: string | null
          cost_center?: string | null
          country_code?: string
          created_at?: string
          employee_id?: string
          employment_number?: string | null
          employment_rate?: number
          end_date?: string | null
          form?: string
          fortnox_employee_id?: string | null
          hourly_rate?: number | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          legal_entity_id?: string | null
          monthly_salary?: number | null
          notes?: string | null
          ob_100?: boolean
          ob_50?: boolean
          ob_70?: boolean
          ob_source?: string | null
          overtime_as_comp?: boolean
          pay_type?: string
          pension_lf?: boolean
          probation_end_date?: string | null
          start_date?: string | null
          store_id?: string | null
          tax_adjustment?: number | null
          tax_column?: number | null
          tax_table?: number | null
          tax_type?: string | null
          updated_at?: string
          vacation_days?: number
          vacation_rule?: string
          vacation_supplement_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "employments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employments_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "employments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "employments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      entity_image_comments: {
        Row: {
          author_name: string
          body: string
          created_at: string
          edited_at: string | null
          edited_by: string | null
          edited_by_name: string | null
          id: string
          image_id: string
          region_h: number | null
          region_w: number | null
          region_x: number | null
          region_y: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body: string
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          edited_by_name?: string | null
          id?: string
          image_id: string
          region_h?: number | null
          region_w?: number | null
          region_x?: number | null
          region_y?: number | null
          user_id?: string | null
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          edited_by_name?: string | null
          id?: string
          image_id?: string
          region_h?: number | null
          region_w?: number | null
          region_x?: number | null
          region_y?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_image_comments_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_image_favorites: {
        Row: {
          created_at: string
          id: string
          image_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_image_favorites_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_images: {
        Row: {
          caption: string | null
          caption_edited_at: string | null
          caption_edited_by: string | null
          caption_edited_by_name: string | null
          captured_at: string | null
          checklist_item_id: string | null
          created_at: string
          description: string | null
          entity_id: string | null
          entity_type: string
          floor_plan_id: string | null
          focal_point: string
          id: string
          image_kind: string | null
          is_cover: boolean
          is_featured: boolean
          last_edited_at: string | null
          last_edited_by_staff_id: string | null
          media_kind: string | null
          norm_x: number | null
          norm_y: number | null
          sort_order: number
          status: string
          step_index: number | null
          tags: string[]
          title: string | null
          uploaded_by: string | null
          uploaded_by_name: string | null
          uploaded_by_staff_id: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          caption_edited_at?: string | null
          caption_edited_by?: string | null
          caption_edited_by_name?: string | null
          captured_at?: string | null
          checklist_item_id?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type: string
          floor_plan_id?: string | null
          focal_point?: string
          id?: string
          image_kind?: string | null
          is_cover?: boolean
          is_featured?: boolean
          last_edited_at?: string | null
          last_edited_by_staff_id?: string | null
          media_kind?: string | null
          norm_x?: number | null
          norm_y?: number | null
          sort_order?: number
          status?: string
          step_index?: number | null
          tags?: string[]
          title?: string | null
          uploaded_by?: string | null
          uploaded_by_name?: string | null
          uploaded_by_staff_id?: string | null
          url: string
        }
        Update: {
          caption?: string | null
          caption_edited_at?: string | null
          caption_edited_by?: string | null
          caption_edited_by_name?: string | null
          captured_at?: string | null
          checklist_item_id?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type?: string
          floor_plan_id?: string | null
          focal_point?: string
          id?: string
          image_kind?: string | null
          is_cover?: boolean
          is_featured?: boolean
          last_edited_at?: string | null
          last_edited_by_staff_id?: string | null
          media_kind?: string | null
          norm_x?: number | null
          norm_y?: number | null
          sort_order?: number
          status?: string
          step_index?: number | null
          tags?: string[]
          title?: string | null
          uploaded_by?: string | null
          uploaded_by_name?: string | null
          uploaded_by_staff_id?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_images_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_last_edited_by_staff_id_fkey"
            columns: ["last_edited_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_last_edited_by_staff_id_fkey"
            columns: ["last_edited_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_uploaded_by_staff_id_fkey"
            columns: ["uploaded_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_images_uploaded_by_staff_id_fkey"
            columns: ["uploaded_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      establishments: {
        Row: {
          active: boolean
          approval_number: string | null
          approval_type: string | null
          control_authority: string | null
          created_at: string
          id: string
          identification_mark: string | null
          legal_entity_id: string | null
          mark_image: string | null
          name: string
          note: string | null
          registered_at: string | null
          updated_at: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approval_number?: string | null
          approval_type?: string | null
          control_authority?: string | null
          created_at?: string
          id?: string
          identification_mark?: string | null
          legal_entity_id?: string | null
          mark_image?: string | null
          name: string
          note?: string | null
          registered_at?: string | null
          updated_at?: string
          valid_to?: string | null
        }
        Update: {
          active?: boolean
          approval_number?: string | null
          approval_type?: string | null
          control_authority?: string | null
          created_at?: string
          id?: string
          identification_mark?: string | null
          legal_entity_id?: string | null
          mark_image?: string | null
          name?: string
          note?: string | null
          registered_at?: string | null
          updated_at?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "establishments_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      feed_hamtningar: {
        Row: {
          http_status: number
          id: number
          ip: string | null
          partner_id: string | null
          tidpunkt: string
        }
        ComputedFields: never
        Insert: {
          http_status: number
          id?: never
          ip?: string | null
          partner_id?: string | null
          tidpunkt?: string
        }
        Update: {
          http_status?: number
          id?: never
          ip?: string | null
          partner_id?: string | null
          tidpunkt?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_hamtningar_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "feed_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_partners: {
        Row: {
          aktiv: boolean
          api_nyckel_hash: string | null
          butiksurval: string[]
          cache_byggd: string | null
          cache_json: Json | null
          id: string
          namn: string
          nyckel_skapad: string | null
          senast_hamtad: string | null
          skapad: string
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          api_nyckel_hash?: string | null
          butiksurval?: string[]
          cache_byggd?: string | null
          cache_json?: Json | null
          id?: string
          namn: string
          nyckel_skapad?: string | null
          senast_hamtad?: string | null
          skapad?: string
        }
        Update: {
          aktiv?: boolean
          api_nyckel_hash?: string | null
          butiksurval?: string[]
          cache_byggd?: string | null
          cache_json?: Json | null
          id?: string
          namn?: string
          nyckel_skapad?: string | null
          senast_hamtad?: string | null
          skapad?: string
        }
        Relationships: []
      }
      floor_plan_versions: {
        Row: {
          created_at: string
          floor_plan_id: string
          id: string
          note: string | null
          published_by: string | null
          published_by_name: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          floor_plan_id: string
          id?: string
          note?: string | null
          published_by?: string | null
          published_by_name?: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string
          floor_plan_id?: string
          id?: string
          note?: string | null
          published_by?: string | null
          published_by_name?: string | null
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "floor_plan_versions_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      floor_plans: {
        Row: {
          background_locked: boolean
          background_opacity: number
          background_scale: number
          background_url: string | null
          background_x: number
          background_y: number
          calibration: Json | null
          created_at: string
          created_by: string | null
          floor_label: string | null
          grid_size: number
          height: number
          id: string
          name: string
          published_at: string | null
          px_per_meter: number | null
          status: string
          store_id: string
          updated_at: string
          width: number
        }
        ComputedFields: never
        Insert: {
          background_locked?: boolean
          background_opacity?: number
          background_scale?: number
          background_url?: string | null
          background_x?: number
          background_y?: number
          calibration?: Json | null
          created_at?: string
          created_by?: string | null
          floor_label?: string | null
          grid_size?: number
          height?: number
          id?: string
          name: string
          published_at?: string | null
          px_per_meter?: number | null
          status?: string
          store_id: string
          updated_at?: string
          width?: number
        }
        Update: {
          background_locked?: boolean
          background_opacity?: number
          background_scale?: number
          background_url?: string | null
          background_x?: number
          background_y?: number
          calibration?: Json | null
          created_at?: string
          created_by?: string | null
          floor_label?: string | null
          grid_size?: number
          height?: number
          id?: string
          name?: string
          published_at?: string | null
          px_per_meter?: number | null
          status?: string
          store_id?: string
          updated_at?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "floor_plans_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "floor_plans_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "floor_plans_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      flow_agent_log: {
        Row: {
          agent: string
          created_at: string
          id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          agent: string
          created_at?: string
          id?: string
          text: string
        }
        Update: {
          agent?: string
          created_at?: string
          id?: string
          text?: string
        }
        Relationships: []
      }
      flow_messages: {
        Row: {
          author: string
          author_name: string | null
          body: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
        }
        Update: {
          author?: string
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      flow_prompts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          id: string
          prompt: string
          ran_at: string | null
          result: string | null
          risk: string
          status: string
          target: string
          title: string
          why: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          prompt: string
          ran_at?: string | null
          result?: string | null
          risk?: string
          status?: string
          target: string
          title: string
          why?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          prompt?: string
          ran_at?: string | null
          result?: string | null
          risk?: string
          status?: string
          target?: string
          title?: string
          why?: string | null
        }
        Relationships: []
      }
      flow_tasks: {
        Row: {
          created_at: string
          done_at: string | null
          done_by: string | null
          id: string
          owner: string
          owner_user_id: string | null
          phase: string
          prompt: string | null
          sort_order: number
          status: string
          steps: string | null
          title: string
          why: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          owner?: string
          owner_user_id?: string | null
          phase?: string
          prompt?: string | null
          sort_order?: number
          status?: string
          steps?: string | null
          title: string
          why?: string | null
        }
        Update: {
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          owner?: string
          owner_user_id?: string | null
          phase?: string
          prompt?: string | null
          sort_order?: number
          status?: string
          steps?: string | null
          title?: string
          why?: string | null
        }
        Relationships: []
      }
      fortnox_account_balances: {
        Row: {
          account: string
          balance: number
          cost_center: string
          financial_year: number
          id: string
          legal_entity_code: string
          period: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account: string
          balance?: number
          cost_center?: string
          financial_year: number
          id?: string
          legal_entity_code: string
          period: string
          updated_at?: string
        }
        Update: {
          account?: string
          balance?: number
          cost_center?: string
          financial_year?: number
          id?: string
          legal_entity_code?: string
          period?: string
          updated_at?: string
        }
        Relationships: []
      }
      fortnox_api_log: {
        Row: {
          created_at: string
          duration_ms: number | null
          error: string | null
          id: number
          legal_entity_code: string | null
          method: string | null
          path: string | null
          status_code: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: number
          legal_entity_code?: string | null
          method?: string | null
          path?: string | null
          status_code?: number | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: number
          legal_entity_code?: string | null
          method?: string | null
          path?: string | null
          status_code?: number | null
        }
        Relationships: []
      }
      fortnox_article_map: {
        Row: {
          created_at: string
          fortnox_article_number: string
          id: string
          legal_entity_code: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fortnox_article_number: string
          id?: string
          legal_entity_code: string
          product_id: string
        }
        Update: {
          created_at?: string
          fortnox_article_number?: string
          id?: string
          legal_entity_code?: string
          product_id?: string
        }
        Relationships: []
      }
      fortnox_connections: {
        Row: {
          access_secret_id: string | null
          access_token_expires_at: string | null
          account_type: string
          auto_bookkeep: boolean
          connected_by: string | null
          created_at: string
          fortnox_company_name: string | null
          fortnox_database_number: string | null
          fortnox_org_number: string | null
          id: string
          last_error: string | null
          last_refreshed_at: string | null
          legal_entity_code: string
          legal_entity_name: string
          refresh_lock_until: string | null
          refresh_secret_id: string | null
          scopes: string[]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_secret_id?: string | null
          access_token_expires_at?: string | null
          account_type?: string
          auto_bookkeep?: boolean
          connected_by?: string | null
          created_at?: string
          fortnox_company_name?: string | null
          fortnox_database_number?: string | null
          fortnox_org_number?: string | null
          id?: string
          last_error?: string | null
          last_refreshed_at?: string | null
          legal_entity_code: string
          legal_entity_name: string
          refresh_lock_until?: string | null
          refresh_secret_id?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          access_secret_id?: string | null
          access_token_expires_at?: string | null
          account_type?: string
          auto_bookkeep?: boolean
          connected_by?: string | null
          created_at?: string
          fortnox_company_name?: string | null
          fortnox_database_number?: string | null
          fortnox_org_number?: string | null
          id?: string
          last_error?: string | null
          last_refreshed_at?: string | null
          legal_entity_code?: string
          legal_entity_name?: string
          refresh_lock_until?: string | null
          refresh_secret_id?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      fortnox_customer_map: {
        Row: {
          confirmed: boolean
          created_at: string
          fortnox_customer_number: string
          id: string
          legal_entity_code: string
          makrilltrade_customer_id: string
          match_method: string
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          created_at?: string
          fortnox_customer_number: string
          id?: string
          legal_entity_code: string
          makrilltrade_customer_id: string
          match_method?: string
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          fortnox_customer_number?: string
          id?: string
          legal_entity_code?: string
          makrilltrade_customer_id?: string
          match_method?: string
        }
        Relationships: []
      }
      fortnox_customers: {
        Row: {
          active: boolean
          city: string | null
          country_code: string | null
          currency: string | null
          customer_number: string
          email: string | null
          legal_entity_code: string
          name: string | null
          org_number: string | null
          org_number_norm: string | null
          raw: Json | null
          synced_at: string
          vat_type: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city?: string | null
          country_code?: string | null
          currency?: string | null
          customer_number: string
          email?: string | null
          legal_entity_code: string
          name?: string | null
          org_number?: string | null
          org_number_norm?: never
          raw?: Json | null
          synced_at?: string
          vat_type?: string | null
        }
        Update: {
          active?: boolean
          city?: string | null
          country_code?: string | null
          currency?: string | null
          customer_number?: string
          email?: string | null
          legal_entity_code?: string
          name?: string | null
          org_number?: string | null
          org_number_norm?: never
          raw?: Json | null
          synced_at?: string
          vat_type?: string | null
        }
        Relationships: []
      }
      fortnox_employees: {
        Row: {
          confirmed: boolean
          created_at: string
          employee_number: string
          employment_date: string | null
          first_name: string | null
          id: string
          inactive: boolean
          last_name: string | null
          legal_entity_code: string
          match_method: string | null
          matched_employee_id: string | null
          pnr_hash: string | null
          pnr_last4: string | null
          raw: Json | null
          synced_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          created_at?: string
          employee_number: string
          employment_date?: string | null
          first_name?: string | null
          id?: string
          inactive?: boolean
          last_name?: string | null
          legal_entity_code: string
          match_method?: string | null
          matched_employee_id?: string | null
          pnr_hash?: string | null
          pnr_last4?: string | null
          raw?: Json | null
          synced_at?: string
          updated_at?: string
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          employee_number?: string
          employment_date?: string | null
          first_name?: string | null
          id?: string
          inactive?: boolean
          last_name?: string | null
          legal_entity_code?: string
          match_method?: string | null
          matched_employee_id?: string | null
          pnr_hash?: string | null
          pnr_last4?: string | null
          raw?: Json | null
          synced_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fortnox_employees_matched_employee_id_fkey"
            columns: ["matched_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      fortnox_inbox_scan_state: {
        Row: {
          lease_token: string | null
          lease_until: string | null
          legal_entity_code: string
          state: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          lease_token?: string | null
          lease_until?: string | null
          legal_entity_code: string
          state?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          lease_token?: string | null
          lease_until?: string | null
          legal_entity_code?: string
          state?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      fortnox_invoice_jobs: {
        Row: {
          attempts: number
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          final_pay_date: string | null
          fortnox_balance: number | null
          fortnox_booked: boolean | null
          fortnox_cancelled: boolean | null
          fortnox_document_number: string | null
          fortnox_sent: boolean | null
          fortnox_total: number | null
          fortnox_url: string | null
          id: string
          idempotency_key: string
          last_error: string | null
          legal_entity_code: string
          order_id: string
          order_kind: string
          request_payload: Json | null
          response: Json | null
          status: string
          status_synced_at: string | null
          stock_booked_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          final_pay_date?: string | null
          fortnox_balance?: number | null
          fortnox_booked?: boolean | null
          fortnox_cancelled?: boolean | null
          fortnox_document_number?: string | null
          fortnox_sent?: boolean | null
          fortnox_total?: number | null
          fortnox_url?: string | null
          id?: string
          idempotency_key: string
          last_error?: string | null
          legal_entity_code: string
          order_id: string
          order_kind?: string
          request_payload?: Json | null
          response?: Json | null
          status?: string
          status_synced_at?: string | null
          stock_booked_at?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          final_pay_date?: string | null
          fortnox_balance?: number | null
          fortnox_booked?: boolean | null
          fortnox_cancelled?: boolean | null
          fortnox_document_number?: string | null
          fortnox_sent?: boolean | null
          fortnox_total?: number | null
          fortnox_url?: string | null
          id?: string
          idempotency_key?: string
          last_error?: string | null
          legal_entity_code?: string
          order_id?: string
          order_kind?: string
          request_payload?: Json | null
          response?: Json | null
          status?: string
          status_synced_at?: string | null
          stock_booked_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      fortnox_ledger_sync_state: {
        Row: {
          balance_rows: number
          details: Json | null
          last_error: string | null
          last_run_at: string | null
          last_success_at: string | null
          last_voucher_date: string | null
          legal_entity_code: string
          updated_at: string
          vouchers_fetched: number
        }
        ComputedFields: never
        Insert: {
          balance_rows?: number
          details?: Json | null
          last_error?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          last_voucher_date?: string | null
          legal_entity_code: string
          updated_at?: string
          vouchers_fetched?: number
        }
        Update: {
          balance_rows?: number
          details?: Json | null
          last_error?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          last_voucher_date?: string | null
          legal_entity_code?: string
          updated_at?: string
          vouchers_fetched?: number
        }
        Relationships: []
      }
      fortnox_oauth_states: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          legal_entity_code: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          legal_entity_code: string
          state: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          legal_entity_code?: string
          state?: string
        }
        Relationships: []
      }
      fortnox_supplier_invoices: {
        Row: {
          balance: number | null
          cancelled: boolean
          currency: string | null
          due_date: string | null
          fetched_at: string
          given_number: string
          id: string
          invoice_date: string | null
          invoice_number: string | null
          legal_entity_code: string
          paid: boolean
          supplier_name: string | null
          supplier_number: string | null
          total: number | null
        }
        ComputedFields: never
        Insert: {
          balance?: number | null
          cancelled?: boolean
          currency?: string | null
          due_date?: string | null
          fetched_at?: string
          given_number: string
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          legal_entity_code: string
          paid?: boolean
          supplier_name?: string | null
          supplier_number?: string | null
          total?: number | null
        }
        Update: {
          balance?: number | null
          cancelled?: boolean
          currency?: string | null
          due_date?: string | null
          fetched_at?: string
          given_number?: string
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          legal_entity_code?: string
          paid?: boolean
          supplier_name?: string | null
          supplier_number?: string | null
          total?: number | null
        }
        Relationships: []
      }
      fortnox_vouchers: {
        Row: {
          cost_center: string | null
          description: string | null
          fetched_at: string
          financial_year: number
          id: string
          legal_entity_code: string
          rows: NonNullable<Json>
          transaction_date: string | null
          voucher_number: number
          voucher_series: string
        }
        ComputedFields: never
        Insert: {
          cost_center?: string | null
          description?: string | null
          fetched_at?: string
          financial_year: number
          id?: string
          legal_entity_code: string
          rows?: NonNullable<Json>
          transaction_date?: string | null
          voucher_number: number
          voucher_series: string
        }
        Update: {
          cost_center?: string | null
          description?: string | null
          fetched_at?: string
          financial_year?: number
          id?: string
          legal_entity_code?: string
          rows?: NonNullable<Json>
          transaction_date?: string | null
          voucher_number?: number
          voucher_series?: string
        }
        Relationships: []
      }
      fortnox_wage_code_map: {
        Row: {
          active: boolean
          agreement_area: string
          created_at: string
          fortnox_code: string
          id: string
          legal_entity_id: string
          line_type: string
          notes: string | null
          paxml_code: string | null
          transaction_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          agreement_area?: string
          created_at?: string
          fortnox_code: string
          id?: string
          legal_entity_id: string
          line_type: string
          notes?: string | null
          paxml_code?: string | null
          transaction_type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          agreement_area?: string
          created_at?: string
          fortnox_code?: string
          id?: string
          legal_entity_id?: string
          line_type?: string
          notes?: string | null
          paxml_code?: string | null
          transaction_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      fx_daily_rates: {
        Row: {
          base_currency: string
          created_at: string
          id: string
          quote_currency: string
          rate: number
          rate_date: string
          source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_currency: string
          created_at?: string
          id?: string
          quote_currency?: string
          rate: number
          rate_date: string
          source?: string | null
          updated_at?: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          id?: string
          quote_currency?: string
          rate?: number
          rate_date?: string
          source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      haccp_cook_journal: {
        Row: {
          basis: string | null
          batch: string | null
          chill_end_at: string | null
          chill_end_temp_c: number | null
          chill_minutes: number | null
          chill_start_at: string | null
          chill_status: string | null
          cook_done_at: string
          cooked_on: string
          core_status: string
          core_temp_c: number
          created_at: string
          deviation_id: string | null
          entered_at: string
          entered_by: string | null
          entered_by_name: string | null
          id: string
          is_late: boolean
          lot_id: string | null
          measured_by: string | null
          measured_by_name: string
          product_id: string
          sheet_ref: string
          status: string
          store_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          basis?: string | null
          batch?: string | null
          chill_end_at?: string | null
          chill_end_temp_c?: number | null
          chill_minutes?: number | null
          chill_start_at?: string | null
          chill_status?: string | null
          cook_done_at: string
          cooked_on: string
          core_status?: string
          core_temp_c: number
          created_at?: string
          deviation_id?: string | null
          entered_at?: string
          entered_by?: string | null
          entered_by_name?: string | null
          id?: string
          is_late?: boolean
          lot_id?: string | null
          measured_by?: string | null
          measured_by_name: string
          product_id: string
          sheet_ref: string
          status?: string
          store_id: string
          weight_kg?: number | null
        }
        Update: {
          basis?: string | null
          batch?: string | null
          chill_end_at?: string | null
          chill_end_temp_c?: number | null
          chill_minutes?: number | null
          chill_start_at?: string | null
          chill_status?: string | null
          cook_done_at?: string
          cooked_on?: string
          core_status?: string
          core_temp_c?: number
          created_at?: string
          deviation_id?: string | null
          entered_at?: string
          entered_by?: string | null
          entered_by_name?: string | null
          id?: string
          is_late?: boolean
          lot_id?: string | null
          measured_by?: string | null
          measured_by_name?: string
          product_id?: string
          sheet_ref?: string
          status?: string
          store_id?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "haccp_cook_journal_deviation_id_fkey"
            columns: ["deviation_id"]
            isOneToOne: false
            referencedRelation: "deviations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_measured_by_fkey"
            columns: ["measured_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_measured_by_fkey"
            columns: ["measured_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_cook_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      haccp_day_reviews: {
        Row: {
          created_at: string
          day: string
          id: string
          reopen_log: NonNullable<Json>
          sections: NonNullable<Json>
          signed_at: string | null
          signed_by_name: string | null
          signed_by_staff_id: string | null
          signed_by_user: string | null
          snapshot: Json | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          id?: string
          reopen_log?: NonNullable<Json>
          sections?: NonNullable<Json>
          signed_at?: string | null
          signed_by_name?: string | null
          signed_by_staff_id?: string | null
          signed_by_user?: string | null
          snapshot?: Json | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          reopen_log?: NonNullable<Json>
          sections?: NonNullable<Json>
          signed_at?: string | null
          signed_by_name?: string | null
          signed_by_staff_id?: string | null
          signed_by_user?: string | null
          snapshot?: Json | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "haccp_day_reviews_signed_by_staff_id_fkey"
            columns: ["signed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_day_reviews_signed_by_staff_id_fkey"
            columns: ["signed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_day_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "haccp_day_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "haccp_day_reviews_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      haccp_dokument_logg: {
        Row: {
          andrad_at: string | null
          borttagen_at: string | null
          created_at: string
          filnamn: string
          id: string
          notifierad_at: string | null
          sokvag: string
          store_id: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          andrad_at?: string | null
          borttagen_at?: string | null
          created_at?: string
          filnamn: string
          id?: string
          notifierad_at?: string | null
          sokvag: string
          store_id: string
          version?: string | null
        }
        Update: {
          andrad_at?: string | null
          borttagen_at?: string | null
          created_at?: string
          filnamn?: string
          id?: string
          notifierad_at?: string | null
          sokvag?: string
          store_id?: string
          version?: string | null
        }
        Relationships: []
      }
      haccp_history_access: {
        Row: {
          created_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      haccp_week_reviews: {
        Row: {
          comment: string
          id: string
          signed_at: string
          signed_by_name: string
          signed_by_staff_id: string | null
          signed_by_user: string
          snapshot: NonNullable<Json>
          store_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          comment: string
          id?: string
          signed_at?: string
          signed_by_name: string
          signed_by_staff_id?: string | null
          signed_by_user: string
          snapshot?: NonNullable<Json>
          store_id: string
          week_start: string
        }
        Update: {
          comment?: string
          id?: string
          signed_at?: string
          signed_by_name?: string
          signed_by_staff_id?: string | null
          signed_by_user?: string
          snapshot?: NonNullable<Json>
          store_id?: string
          week_start?: string
        }
        Relationships: []
      }
      holiday_calendar: {
        Row: {
          country_code: string
          created_at: string
          holiday_date: string
          id: string
          is_half_day: boolean
          is_public_holiday: boolean
          label: string
          legal_entity_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          holiday_date: string
          id?: string
          is_half_day?: boolean
          is_public_holiday?: boolean
          label: string
          legal_entity_id?: string | null
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          holiday_date?: string
          id?: string
          is_half_day?: boolean
          is_public_holiday?: boolean
          label?: string
          legal_entity_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      hr_notification_preferences: {
        Row: {
          category: string
          created_at: string
          email: boolean
          employee_id: string | null
          id: string
          in_app: boolean
          legal_entity_id: string | null
          sms: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          email?: boolean
          employee_id?: string | null
          id?: string
          in_app?: boolean
          legal_entity_id?: string | null
          sms?: boolean
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          email?: boolean
          employee_id?: string | null
          id?: string
          in_app?: boolean
          legal_entity_id?: string | null
          sms?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_notification_preferences_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_notification_preferences_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      hr_notifications: {
        Row: {
          attempts: number
          body: string | null
          category: string
          channel: string
          created_at: string
          dedupe_key: string | null
          employee_id: string | null
          error: string | null
          id: string
          next_attempt_at: string | null
          payload: NonNullable<Json>
          read_at: string | null
          recipient: string | null
          sent_at: string | null
          status: string
          template_key: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body?: string | null
          category?: string
          channel: string
          created_at?: string
          dedupe_key?: string | null
          employee_id?: string | null
          error?: string | null
          id?: string
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient?: string | null
          sent_at?: string | null
          status?: string
          template_key: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          body?: string | null
          category?: string
          channel?: string
          created_at?: string
          dedupe_key?: string | null
          employee_id?: string | null
          error?: string | null
          id?: string
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient?: string | null
          sent_at?: string | null
          status?: string
          template_key?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_notifications_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_recipients: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      image_activity: {
        Row: {
          action_type: string
          actor_name: string | null
          change_group_id: string | null
          created_at: string
          field_name: string | null
          id: string
          media_id: string
          new_value: string | null
          old_value: string | null
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_name?: string | null
          change_group_id?: string | null
          created_at?: string
          field_name?: string | null
          id?: string
          media_id: string
          new_value?: string | null
          old_value?: string | null
          staff_id?: string | null
        }
        Update: {
          action_type?: string
          actor_name?: string | null
          change_group_id?: string | null
          created_at?: string
          field_name?: string | null
          id?: string
          media_id?: string
          new_value?: string | null
          old_value?: string | null
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "image_activity_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_activity_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_activity_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      image_feature_runs: {
        Row: {
          created_at: string
          day: string
          entity_id: string
          entity_type: string
          id: string
          image_count: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          entity_id: string
          entity_type: string
          id?: string
          image_count?: number
          source?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day?: string
          entity_id?: string
          entity_type?: string
          id?: string
          image_count?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      image_group_items: {
        Row: {
          created_at: string
          group_id: string
          id: string
          image_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          image_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          image_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "image_group_items_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "image_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_group_items_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
        ]
      }
      image_groups: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string | null
          day_key: string | null
          description: string | null
          entity_id: string
          entity_type: string
          id: string
          kind: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          day_key?: string | null
          description?: string | null
          entity_id: string
          entity_type: string
          id?: string
          kind?: string
          name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          day_key?: string | null
          description?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      image_links: {
        Row: {
          created_at: string
          created_by_staff_id: string | null
          entity_id: string
          entity_type: string
          id: string
          media_id: string
          relation_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_staff_id?: string | null
          entity_id: string
          entity_type: string
          id?: string
          media_id: string
          relation_type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_staff_id?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          media_id?: string
          relation_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "image_links_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_links_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_links_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
        ]
      }
      image_observations: {
        Row: {
          comment: string | null
          created_at: string
          created_by_staff_id: string | null
          id: string
          observation_type: string
          resource_location_id: string | null
          store_id: string | null
          updated_at: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          observation_type: string
          resource_location_id?: string | null
          store_id?: string | null
          updated_at?: string
          zone_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          observation_type?: string
          resource_location_id?: string | null
          store_id?: string | null
          updated_at?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "image_observations_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_observations_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_observations_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      image_views: {
        Row: {
          created_at: string
          id: string
          media_id: string
          user_id: string | null
          viewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_id: string
          user_id?: string | null
          viewer_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          media_id?: string
          user_id?: string | null
          viewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "image_views_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "entity_images"
            referencedColumns: ["id"]
          },
        ]
      }
      important_papers: {
        Row: {
          card_brand: string | null
          card_holder: string | null
          card_id: string | null
          card_last4: string | null
          company_logo_url: string | null
          company_name: string | null
          company_website: string | null
          created_at: string
          created_by: string | null
          created_by_staff_id: string | null
          currency: string
          description: string | null
          document_number: string | null
          expense_account: string | null
          expense_category: string | null
          file_mime: string | null
          file_name: string | null
          file_url: string | null
          gross_amount: number | null
          id: string
          is_expense_claim: boolean
          line_items: NonNullable<Json>
          net_amount: number | null
          paid_by_staff_id: string | null
          paper_date: string | null
          paper_type: string
          payment_method: string | null
          store_id: string | null
          tags: string[]
          title: string | null
          updated_at: string
          vat_amount: number | null
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          card_holder?: string | null
          card_id?: string | null
          card_last4?: string | null
          company_logo_url?: string | null
          company_name?: string | null
          company_website?: string | null
          created_at?: string
          created_by?: string | null
          created_by_staff_id?: string | null
          currency?: string
          description?: string | null
          document_number?: string | null
          expense_account?: string | null
          expense_category?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number | null
          id?: string
          is_expense_claim?: boolean
          line_items?: NonNullable<Json>
          net_amount?: number | null
          paid_by_staff_id?: string | null
          paper_date?: string | null
          paper_type?: string
          payment_method?: string | null
          store_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          vat_amount?: number | null
        }
        Update: {
          card_brand?: string | null
          card_holder?: string | null
          card_id?: string | null
          card_last4?: string | null
          company_logo_url?: string | null
          company_name?: string | null
          company_website?: string | null
          created_at?: string
          created_by?: string | null
          created_by_staff_id?: string | null
          currency?: string
          description?: string | null
          document_number?: string | null
          expense_account?: string | null
          expense_category?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number | null
          id?: string
          is_expense_claim?: boolean
          line_items?: NonNullable<Json>
          net_amount?: number | null
          paid_by_staff_id?: string | null
          paper_date?: string | null
          paper_type?: string
          payment_method?: string | null
          store_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "important_papers_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "payment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_created_by_staff_id_fkey"
            columns: ["created_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_paid_by_staff_id_fkey"
            columns: ["paid_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_paid_by_staff_id_fkey"
            columns: ["paid_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "important_papers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "important_papers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      improvement_suggestions: {
        Row: {
          checklist_item_id: string | null
          created_at: string
          created_by_staff_id: string | null
          decided_at: string | null
          decided_by_staff_id: string | null
          decision_note: string | null
          id: string
          observation: string
          proposed_change: string | null
          resource_id: string | null
          status: string
          store_id: string | null
          template_item_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist_item_id?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          decided_at?: string | null
          decided_by_staff_id?: string | null
          decision_note?: string | null
          id?: string
          observation: string
          proposed_change?: string | null
          resource_id?: string | null
          status?: string
          store_id?: string | null
          template_item_id?: string | null
          updated_at?: string
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          decided_at?: string | null
          decided_by_staff_id?: string | null
          decision_note?: string | null
          id?: string
          observation?: string
          proposed_change?: string | null
          resource_id?: string | null
          status?: string
          store_id?: string | null
          template_item_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "improvement_suggestions_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_suggestions_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_suggestions_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_suggestions_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_suggestions_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      incoming_deliveries: {
        Row: {
          created_at: string | null
          delivery_number: string
          fx_rate_date: string | null
          fx_rate_to_entity: number | null
          fx_source: string | null
          id: string
          notes: string | null
          received_by: string | null
          received_date: string
          source_currency: string | null
          status: string
          supplier_id: string | null
          total_cost: number | null
          total_cost_source: number | null
          total_weight: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          delivery_number: string
          fx_rate_date?: string | null
          fx_rate_to_entity?: number | null
          fx_source?: string | null
          id?: string
          notes?: string | null
          received_by?: string | null
          received_date?: string
          source_currency?: string | null
          status?: string
          supplier_id?: string | null
          total_cost?: number | null
          total_cost_source?: number | null
          total_weight?: number | null
        }
        Update: {
          created_at?: string | null
          delivery_number?: string
          fx_rate_date?: string | null
          fx_rate_to_entity?: number | null
          fx_source?: string | null
          id?: string
          notes?: string | null
          received_by?: string | null
          received_date?: string
          source_currency?: string | null
          status?: string
          supplier_id?: string | null
          total_cost?: number | null
          total_cost_source?: number | null
          total_weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "incoming_deliveries_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      incoming_delivery_lines: {
        Row: {
          batch_number: string | null
          best_before: string | null
          colli_count: number | null
          delivery_id: string
          faktiskt_fangstomrade: string | null
          final_price_per_kg: number | null
          fx_rate: number | null
          id: string
          journal_row: string | null
          location_id: string | null
          lot_id: string | null
          notes: string | null
          price_status: string
          price_variance: number | null
          product_id: string
          quantity: number
          redskapskategori: string | null
          source_currency: string | null
          total_cost: number | null
          unit_cost: number
          unit_cost_source: number | null
          upptinad: boolean
        }
        ComputedFields: never
        Insert: {
          batch_number?: string | null
          best_before?: string | null
          colli_count?: number | null
          delivery_id: string
          faktiskt_fangstomrade?: string | null
          final_price_per_kg?: number | null
          fx_rate?: number | null
          id?: string
          journal_row?: string | null
          location_id?: string | null
          lot_id?: string | null
          notes?: string | null
          price_status?: string
          price_variance?: number | null
          product_id: string
          quantity: number
          redskapskategori?: string | null
          source_currency?: string | null
          total_cost?: never
          unit_cost: number
          unit_cost_source?: number | null
          upptinad?: boolean
        }
        Update: {
          batch_number?: string | null
          best_before?: string | null
          colli_count?: number | null
          delivery_id?: string
          faktiskt_fangstomrade?: string | null
          final_price_per_kg?: number | null
          fx_rate?: number | null
          id?: string
          journal_row?: string | null
          location_id?: string | null
          lot_id?: string | null
          notes?: string | null
          price_status?: string
          price_variance?: number | null
          product_id?: string
          quantity?: number
          redskapskategori?: string | null
          source_currency?: string | null
          total_cost?: never
          unit_cost?: number
          unit_cost_source?: number | null
          upptinad?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "incoming_delivery_lines_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "incoming_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incoming_delivery_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inkop_morgonrutin_runs: {
        Row: {
          attesterade: number
          behover_atgard: NonNullable<Json>
          bokforda: number
          butikspris: Json | null
          error: string | null
          finished_at: string | null
          hoppade: NonNullable<Json>
          id: string
          message: string | null
          partier: number
          started_at: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          attesterade?: number
          behover_atgard?: NonNullable<Json>
          bokforda?: number
          butikspris?: Json | null
          error?: string | null
          finished_at?: string | null
          hoppade?: NonNullable<Json>
          id?: string
          message?: string | null
          partier?: number
          started_at?: string
          status?: string
          trigger?: string
        }
        Update: {
          attesterade?: number
          behover_atgard?: NonNullable<Json>
          bokforda?: number
          butikspris?: Json | null
          error?: string | null
          finished_at?: string | null
          hoppade?: NonNullable<Json>
          id?: string
          message?: string | null
          partier?: number
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: []
      }
      inspector_sessions: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          reason: string
          revoked_at: string | null
          starts_at: string
          token_hash: string
          work_site_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          reason: string
          revoked_at?: string | null
          starts_at?: string
          token_hash: string
          work_site_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          starts_at?: string
          token_hash?: string
          work_site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspector_sessions_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      instrument_ice_tests: {
        Row: {
          action: string | null
          approved: boolean
          created_at: string
          created_by: string | null
          id: string
          instrument_id: string
          measured_by_name: string
          reading_c: number
          store_id: string
          tested_on: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          approved: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          instrument_id: string
          measured_by_name: string
          reading_c: number
          store_id: string
          tested_on: string
        }
        Update: {
          action?: string | null
          approved?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          instrument_id?: string
          measured_by_name?: string
          reading_c?: number
          store_id?: string
          tested_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "instrument_ice_tests_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instruments"
            referencedColumns: ["id"]
          },
        ]
      }
      instruments: {
        Row: {
          active: boolean
          calibration_interval_months: number
          created_at: string
          establishment_id: string | null
          id: string
          instrument_type: string
          last_calibrated: string | null
          name: string
          next_calibration: string | null
          note: string | null
          placement: string | null
          serial_number: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          calibration_interval_months?: number
          created_at?: string
          establishment_id?: string | null
          id?: string
          instrument_type?: string
          last_calibrated?: string | null
          name: string
          next_calibration?: string | null
          note?: string | null
          placement?: string | null
          serial_number?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          calibration_interval_months?: number
          created_at?: string
          establishment_id?: string | null
          id?: string
          instrument_type?: string
          last_calibrated?: string | null
          name?: string
          next_calibration?: string | null
          note?: string | null
          placement?: string | null
          serial_number?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instruments_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instruments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "instruments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instruments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      integration_log: {
        Row: {
          action: string | null
          av: string | null
          butik: string | null
          created_at: string
          data_sammanfattning: string | null
          duration_ms: number | null
          error: string | null
          id: string
          kall_id: string | null
          kalla: string | null
          result: string
          svar: Json | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          av?: string | null
          butik?: string | null
          created_at?: string
          data_sammanfattning?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          kall_id?: string | null
          kalla?: string | null
          result: string
          svar?: Json | null
        }
        Update: {
          action?: string | null
          av?: string | null
          butik?: string | null
          created_at?: string
          data_sammanfattning?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          kall_id?: string | null
          kalla?: string | null
          result?: string
          svar?: Json | null
        }
        Relationships: []
      }
      intercompany_invoices: {
        Row: {
          amount_ex_vat: number
          buyer_legal_entity_id: string
          created_at: string
          currency: string
          document_number: string | null
          id: string
          note: string | null
          seller_legal_entity_id: string
          status: string
          transfer_order_id: string
          updated_at: string
          vat_amount: number
          vat_regime: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ex_vat?: number
          buyer_legal_entity_id: string
          created_at?: string
          currency?: string
          document_number?: string | null
          id?: string
          note?: string | null
          seller_legal_entity_id: string
          status?: string
          transfer_order_id: string
          updated_at?: string
          vat_amount?: number
          vat_regime?: string | null
        }
        Update: {
          amount_ex_vat?: number
          buyer_legal_entity_id?: string
          created_at?: string
          currency?: string
          document_number?: string | null
          id?: string
          note?: string | null
          seller_legal_entity_id?: string
          status?: string
          transfer_order_id?: string
          updated_at?: string
          vat_amount?: number
          vat_regime?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intercompany_invoices_buyer_legal_entity_id_fkey"
            columns: ["buyer_legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "intercompany_invoices_seller_legal_entity_id_fkey"
            columns: ["seller_legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "intercompany_invoices_transfer_order_id_fkey"
            columns: ["transfer_order_id"]
            isOneToOne: true
            referencedRelation: "transfer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_report_lines: {
        Row: {
          category: string | null
          cost_price: number
          counted_qty_kg: number | null
          diff_kg: number | null
          diff_reason: string | null
          diff_value: number | null
          expected_qty_kg: number | null
          id: string
          line_value: number
          product_id: string
          product_name: string
          quantity: number
          report_id: string
          sku: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cost_price?: number
          counted_qty_kg?: number | null
          diff_kg?: number | null
          diff_reason?: string | null
          diff_value?: number | null
          expected_qty_kg?: number | null
          id?: string
          line_value?: number
          product_id: string
          product_name: string
          quantity?: number
          report_id: string
          sku?: string | null
          unit?: string | null
        }
        Update: {
          category?: string | null
          cost_price?: number
          counted_qty_kg?: number | null
          diff_kg?: number | null
          diff_reason?: string | null
          diff_value?: number | null
          expected_qty_kg?: number | null
          id?: string
          line_value?: number
          product_id?: string
          product_name?: string
          quantity?: number
          report_id?: string
          sku?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_report_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "inventory_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_reports: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          count_session_id: string | null
          id: string
          line_count: number
          location_id: string | null
          location_name: string | null
          notes: string | null
          reported_at: string
          reported_by: string | null
          started_at: string | null
          status: string
          store_id: string
          total_diff_kg: number
          total_diff_value: number
          total_value: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          count_session_id?: string | null
          id?: string
          line_count?: number
          location_id?: string | null
          location_name?: string | null
          notes?: string | null
          reported_at?: string
          reported_by?: string | null
          started_at?: string | null
          status?: string
          store_id: string
          total_diff_kg?: number
          total_diff_value?: number
          total_value?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          count_session_id?: string | null
          id?: string
          line_count?: number
          location_id?: string | null
          location_name?: string | null
          notes?: string | null
          reported_at?: string
          reported_by?: string | null
          started_at?: string | null
          status?: string
          store_id?: string
          total_diff_kg?: number
          total_diff_value?: number
          total_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_reports_count_session_id_fkey"
            columns: ["count_session_id"]
            isOneToOne: false
            referencedRelation: "stock_count_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "inventory_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "inventory_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      investor_profiles: {
        Row: {
          account_type: string
          address: string | null
          base_currency: string
          country: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          first_name: string
          iban: string | null
          id: string
          investor_classification: string | null
          kyc_completed: boolean
          last_name: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          suitability_passed: boolean
          telephone: string | null
          user_id: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          address?: string | null
          base_currency?: string
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email: string
          first_name: string
          iban?: string | null
          id?: string
          investor_classification?: string | null
          kyc_completed?: boolean
          last_name: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suitability_passed?: boolean
          telephone?: string | null
          user_id: string
          verification_status?: string
        }
        Update: {
          account_type?: string
          address?: string | null
          base_currency?: string
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          first_name?: string
          iban?: string | null
          id?: string
          investor_classification?: string | null
          kyc_completed?: boolean
          last_name?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suitability_passed?: boolean
          telephone?: string | null
          user_id?: string
          verification_status?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          job_name: string
          ran_at: string
          result: Json | null
          run_date: string
        }
        ComputedFields: never
        Insert: {
          job_name: string
          ran_at?: string
          result?: Json | null
          run_date: string
        }
        Update: {
          job_name?: string
          ran_at?: string
          result?: Json | null
          run_date?: string
        }
        Relationships: []
      }
      label_article_edits: {
        Row: {
          article_id: string
          data: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          data?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          article_id?: string
          data?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      label_articles: {
        Row: {
          data: NonNullable<Json>
          family_id: string
          id: string
          name: string
          product_group: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          family_id: string
          id: string
          name: string
          product_group: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          family_id?: string
          id?: string
          name?: string
          product_group?: string
          updated_at?: string
        }
        Relationships: []
      }
      label_family_edits: {
        Row: {
          data: NonNullable<Json>
          family_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          family_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          data?: NonNullable<Json>
          family_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      label_print_log: {
        Row: {
          article_id: string
          copies: number
          details: NonNullable<Json>
          id: string
          is_test: boolean
          printed_at: string
          printed_by: string | null
          test_marked_at: string | null
          test_marked_by: string | null
          test_reason: string | null
          weight_g: number | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          copies?: number
          details?: NonNullable<Json>
          id?: string
          is_test?: boolean
          printed_at?: string
          printed_by?: string | null
          test_marked_at?: string | null
          test_marked_by?: string | null
          test_reason?: string | null
          weight_g?: number | null
        }
        Update: {
          article_id?: string
          copies?: number
          details?: NonNullable<Json>
          id?: string
          is_test?: boolean
          printed_at?: string
          printed_by?: string | null
          test_marked_at?: string | null
          test_marked_by?: string | null
          test_reason?: string | null
          weight_g?: number | null
        }
        Relationships: []
      }
      label_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      landing_settings: {
        Row: {
          card_subtitle: string
          card_title: string
          headline: string
          headline_color: string
          headline_font: string
          headline_size: number
          headline_weight: number
          id: string
          logo_size: number
          logo_url: string | null
          subheadline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_subtitle?: string
          card_title?: string
          headline?: string
          headline_color?: string
          headline_font?: string
          headline_size?: number
          headline_weight?: number
          id?: string
          logo_size?: number
          logo_url?: string | null
          subheadline?: string
          updated_at?: string
        }
        Update: {
          card_subtitle?: string
          card_title?: string
          headline?: string
          headline_color?: string
          headline_font?: string
          headline_size?: number
          headline_weight?: number
          id?: string
          logo_size?: number
          logo_url?: string | null
          subheadline?: string
          updated_at?: string
        }
        Relationships: []
      }
      legal_entities: {
        Row: {
          accounting_config: NonNullable<Json>
          accounting_provider: string | null
          active: boolean
          country: string
          country_tag: string | null
          created_at: string
          currency: string
          fiscal_year_end: string | null
          legal_entity_id: string
          legal_name: string
          locale: string
          org_nr: string
          series_code: string | null
          tenant_id: string | null
          updated_at: string
          vat_regime: string | null
          vat_registration: string | null
          vat_rules: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          accounting_config?: NonNullable<Json>
          accounting_provider?: string | null
          active?: boolean
          country: string
          country_tag?: string | null
          created_at?: string
          currency: string
          fiscal_year_end?: string | null
          legal_entity_id: string
          legal_name: string
          locale?: string
          org_nr: string
          series_code?: string | null
          tenant_id?: string | null
          updated_at?: string
          vat_regime?: string | null
          vat_registration?: string | null
          vat_rules?: NonNullable<Json>
        }
        Update: {
          accounting_config?: NonNullable<Json>
          accounting_provider?: string | null
          active?: boolean
          country?: string
          country_tag?: string | null
          created_at?: string
          currency?: string
          fiscal_year_end?: string | null
          legal_entity_id?: string
          legal_name?: string
          locale?: string
          org_nr?: string
          series_code?: string | null
          tenant_id?: string | null
          updated_at?: string
          vat_regime?: string | null
          vat_registration?: string | null
          vat_rules?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "legal_entities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lf_pension_exports: {
        Row: {
          created_at: string
          downloaded_at: string | null
          downloaded_by: string | null
          file_path: string | null
          format_version: string
          generated_by: string | null
          id: string
          legal_entity_id: string
          payroll_period_id: string
          row_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          downloaded_at?: string | null
          downloaded_by?: string | null
          file_path?: string | null
          format_version?: string
          generated_by?: string | null
          id?: string
          legal_entity_id: string
          payroll_period_id: string
          row_count?: number
        }
        Update: {
          created_at?: string
          downloaded_at?: string | null
          downloaded_by?: string | null
          file_path?: string | null
          format_version?: string
          generated_by?: string | null
          id?: string
          legal_entity_id?: string
          payroll_period_id?: string
          row_count?: number
        }
        Relationships: []
      }
      lot_documents: {
        Row: {
          created_at: string
          document_number: string | null
          document_type: string
          file_name: string | null
          file_path: string | null
          id: string
          issued_date: string | null
          issuer: string | null
          lot_id: string
          note: string | null
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_number?: string | null
          document_type: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          issued_date?: string | null
          issuer?: string | null
          lot_id: string
          note?: string | null
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          document_number?: string | null
          document_type?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          issued_date?: string | null
          issuer?: string | null
          lot_id?: string
          note?: string | null
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lot_documents_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "lot_documents_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      lot_transformations: {
        Row: {
          created_at: string
          created_by: string | null
          from_lot_id: string
          id: string
          production_order_id: string | null
          quantity_in_kg: number
          quantity_out_kg: number
          to_lot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_lot_id: string
          id?: string
          production_order_id?: string | null
          quantity_in_kg: number
          quantity_out_kg: number
          to_lot_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_lot_id?: string
          id?: string
          production_order_id?: string | null
          quantity_in_kg?: number
          quantity_out_kg?: number
          to_lot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lot_transformations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_transformations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_transformations_from_lot_id_fkey"
            columns: ["from_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "lot_transformations_from_lot_id_fkey"
            columns: ["from_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_transformations_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_transformations_to_lot_id_fkey"
            columns: ["to_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "lot_transformations_to_lot_id_fkey"
            columns: ["to_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      lots: {
        Row: {
          auction_destination: string | null
          auction_lot_number: string | null
          auction_status: string | null
          best_before: string | null
          bivalve_doc_issuer: string | null
          bivalve_doc_number: string | null
          bivalve_doc_valid_to: string | null
          bivalve_heat_treated: boolean
          bivalve_registration_doc: string | null
          box_photo_url: string | null
          box_photo_urls: string[] | null
          catch_area: string | null
          catch_date_from: string | null
          catch_date_to: string | null
          certificate: string | null
          certified_program: string | null
          colli_count: number | null
          commercial_name: string | null
          cost_pending_settlement: boolean
          created_at: string
          created_by: string | null
          exempt_until: string | null
          exemption_reason: string | null
          exemption_source: string | null
          field_sources: NonNullable<Json>
          final_unit_cost: number | null
          fishing_gear: string | null
          fishing_gear_code: string | null
          fishing_trip_id: string | null
          freeze_by: string | null
          freeze_end: string | null
          freeze_start: string | null
          freeze_temp: number | null
          fx_rate: number | null
          grade: string | null
          harvest_date: string | null
          id: string
          incoming_catch_cert: string | null
          invoice_date: string | null
          invoice_number: string | null
          is_bivalve: boolean
          is_test: boolean
          is_thawed: boolean
          latin_name: string | null
          legal_entity_id: string | null
          lot_number: string
          nominal_weight_per_colli: number | null
          origin_lot_id: string | null
          parasite_treatment_required: boolean
          parent_lot_id: string | null
          preliminary_unit_cost: number | null
          presentation: string | null
          price_finalized_at: string | null
          price_finalized_by: string | null
          price_status: string
          produced_on: string | null
          product_id: string | null
          production_area_classification: string | null
          production_method: string | null
          purification_center: string | null
          quantity_kg: number
          receiving_temp_c: number | null
          receiving_temp_deviation_reason: string | null
          receiving_temp_measured_at: string | null
          receiving_temp_recorded_at: string | null
          receiving_temp_recorded_by: string | null
          receiving_temp_source: string | null
          ring_reference: string | null
          seal_number: string | null
          source_currency: string | null
          species_fao_code: string | null
          split_index: number | null
          statistical_doc: string | null
          status: string
          supplier_id: string | null
          supplier_lot_id: string | null
          terminated_reason: string | null
          test_marked_at: string | null
          test_marked_by: string | null
          test_reason: string | null
          traceability_required: boolean
          unit_cost: number | null
          unit_cost_source: number | null
          updated_at: string
          vessel_name: string | null
          vessel_nation: string | null
          vessel_reg: string | null
        }
        ComputedFields: never
        Insert: {
          auction_destination?: string | null
          auction_lot_number?: string | null
          auction_status?: string | null
          best_before?: string | null
          bivalve_doc_issuer?: string | null
          bivalve_doc_number?: string | null
          bivalve_doc_valid_to?: string | null
          bivalve_heat_treated?: boolean
          bivalve_registration_doc?: string | null
          box_photo_url?: string | null
          box_photo_urls?: string[] | null
          catch_area?: string | null
          catch_date_from?: string | null
          catch_date_to?: string | null
          certificate?: string | null
          certified_program?: string | null
          colli_count?: number | null
          commercial_name?: string | null
          cost_pending_settlement?: boolean
          created_at?: string
          created_by?: string | null
          exempt_until?: string | null
          exemption_reason?: string | null
          exemption_source?: string | null
          field_sources?: NonNullable<Json>
          final_unit_cost?: number | null
          fishing_gear?: string | null
          fishing_gear_code?: string | null
          fishing_trip_id?: string | null
          freeze_by?: string | null
          freeze_end?: string | null
          freeze_start?: string | null
          freeze_temp?: number | null
          fx_rate?: number | null
          grade?: string | null
          harvest_date?: string | null
          id?: string
          incoming_catch_cert?: string | null
          invoice_date?: string | null
          invoice_number?: string | null
          is_bivalve?: boolean
          is_test?: boolean
          is_thawed?: boolean
          latin_name?: string | null
          legal_entity_id?: string | null
          lot_number?: string
          nominal_weight_per_colli?: number | null
          origin_lot_id?: string | null
          parasite_treatment_required?: boolean
          parent_lot_id?: string | null
          preliminary_unit_cost?: number | null
          presentation?: string | null
          price_finalized_at?: string | null
          price_finalized_by?: string | null
          price_status?: string
          produced_on?: string | null
          product_id?: string | null
          production_area_classification?: string | null
          production_method?: string | null
          purification_center?: string | null
          quantity_kg?: number
          receiving_temp_c?: number | null
          receiving_temp_deviation_reason?: string | null
          receiving_temp_measured_at?: string | null
          receiving_temp_recorded_at?: string | null
          receiving_temp_recorded_by?: string | null
          receiving_temp_source?: string | null
          ring_reference?: string | null
          seal_number?: string | null
          source_currency?: string | null
          species_fao_code?: string | null
          split_index?: number | null
          statistical_doc?: string | null
          status?: string
          supplier_id?: string | null
          supplier_lot_id?: string | null
          terminated_reason?: string | null
          test_marked_at?: string | null
          test_marked_by?: string | null
          test_reason?: string | null
          traceability_required?: boolean
          unit_cost?: number | null
          unit_cost_source?: number | null
          updated_at?: string
          vessel_name?: string | null
          vessel_nation?: string | null
          vessel_reg?: string | null
        }
        Update: {
          auction_destination?: string | null
          auction_lot_number?: string | null
          auction_status?: string | null
          best_before?: string | null
          bivalve_doc_issuer?: string | null
          bivalve_doc_number?: string | null
          bivalve_doc_valid_to?: string | null
          bivalve_heat_treated?: boolean
          bivalve_registration_doc?: string | null
          box_photo_url?: string | null
          box_photo_urls?: string[] | null
          catch_area?: string | null
          catch_date_from?: string | null
          catch_date_to?: string | null
          certificate?: string | null
          certified_program?: string | null
          colli_count?: number | null
          commercial_name?: string | null
          cost_pending_settlement?: boolean
          created_at?: string
          created_by?: string | null
          exempt_until?: string | null
          exemption_reason?: string | null
          exemption_source?: string | null
          field_sources?: NonNullable<Json>
          final_unit_cost?: number | null
          fishing_gear?: string | null
          fishing_gear_code?: string | null
          fishing_trip_id?: string | null
          freeze_by?: string | null
          freeze_end?: string | null
          freeze_start?: string | null
          freeze_temp?: number | null
          fx_rate?: number | null
          grade?: string | null
          harvest_date?: string | null
          id?: string
          incoming_catch_cert?: string | null
          invoice_date?: string | null
          invoice_number?: string | null
          is_bivalve?: boolean
          is_test?: boolean
          is_thawed?: boolean
          latin_name?: string | null
          legal_entity_id?: string | null
          lot_number?: string
          nominal_weight_per_colli?: number | null
          origin_lot_id?: string | null
          parasite_treatment_required?: boolean
          parent_lot_id?: string | null
          preliminary_unit_cost?: number | null
          presentation?: string | null
          price_finalized_at?: string | null
          price_finalized_by?: string | null
          price_status?: string
          produced_on?: string | null
          product_id?: string | null
          production_area_classification?: string | null
          production_method?: string | null
          purification_center?: string | null
          quantity_kg?: number
          receiving_temp_c?: number | null
          receiving_temp_deviation_reason?: string | null
          receiving_temp_measured_at?: string | null
          receiving_temp_recorded_at?: string | null
          receiving_temp_recorded_by?: string | null
          receiving_temp_source?: string | null
          ring_reference?: string | null
          seal_number?: string | null
          source_currency?: string | null
          species_fao_code?: string | null
          split_index?: number | null
          statistical_doc?: string | null
          status?: string
          supplier_id?: string | null
          supplier_lot_id?: string | null
          terminated_reason?: string | null
          test_marked_at?: string | null
          test_marked_by?: string | null
          test_reason?: string | null
          traceability_required?: boolean
          unit_cost?: number | null
          unit_cost_source?: number | null
          updated_at?: string
          vessel_name?: string | null
          vessel_nation?: string | null
          vessel_reg?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_freeze_by_fkey"
            columns: ["freeze_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_freeze_by_fkey"
            columns: ["freeze_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "lots_parent_lot_id_fkey"
            columns: ["parent_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "lots_parent_lot_id_fkey"
            columns: ["parent_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      machine_columns: {
        Row: {
          col_type: string
          created_at: string
          id: string
          key: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          col_type?: string
          created_at?: string
          id?: string
          key: string
          label: string
          sort_order?: number
        }
        Update: {
          col_type?: string
          created_at?: string
          id?: string
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      machines: {
        Row: {
          comment: string | null
          cooling_service: string | null
          created_at: string
          extra: NonNullable<Json>
          fault: string | null
          finance: string | null
          id: string
          last_serviced: string | null
          make: string | null
          model_year: number | null
          next_service: string | null
          odometer: string | null
          odometer_updated_at: string | null
          reg_number: string
          sort_order: number
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          cooling_service?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          fault?: string | null
          finance?: string | null
          id?: string
          last_serviced?: string | null
          make?: string | null
          model_year?: number | null
          next_service?: string | null
          odometer?: string | null
          odometer_updated_at?: string | null
          reg_number?: string
          sort_order?: number
          status?: string | null
          updated_at?: string
        }
        Update: {
          comment?: string | null
          cooling_service?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          fault?: string | null
          finance?: string | null
          id?: string
          last_serviced?: string | null
          make?: string | null
          model_year?: number | null
          next_service?: string | null
          odometer?: string | null
          odometer_updated_at?: string | null
          reg_number?: string
          sort_order?: number
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mail_intake_failures: {
        Row: {
          attempts: number
          created_at: string
          detail: string | null
          from_email: string | null
          from_name: string | null
          id: string
          last_attempt_at: string
          legal_entity_id: string | null
          message_id: string
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          resolved_document_id: string | null
          sent_at: string | null
          size_bytes: number | null
          status: string
          subject: string | null
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          detail?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          last_attempt_at?: string
          legal_entity_id?: string | null
          message_id: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_document_id?: string | null
          sent_at?: string | null
          size_bytes?: number | null
          status?: string
          subject?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          detail?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          last_attempt_at?: string
          legal_entity_id?: string | null
          message_id?: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_document_id?: string | null
          sent_at?: string | null
          size_bytes?: number | null
          status?: string
          subject?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mail_intake_messages: {
        Row: {
          attachment_count: number
          created_at: string
          error: string | null
          folder: string | null
          from_email: string | null
          from_name: string | null
          id: string
          message_id: string
          received_at: string
          sent_at: string | null
          status: string
          subject: string | null
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_count?: number
          created_at?: string
          error?: string | null
          folder?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          message_id: string
          received_at?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          attachment_count?: number
          created_at?: string
          error?: string | null
          folder?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          message_id?: string
          received_at?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_intake_messages_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_intake_runs: {
        Row: {
          created_at: string
          error: string | null
          fetched: number
          finished_at: string | null
          folder: string | null
          id: string
          ok: boolean
          partial: boolean
          skipped: number
          started_at: string
          stored: number
          unread_without_attachment: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          fetched?: number
          finished_at?: string | null
          folder?: string | null
          id?: string
          ok?: boolean
          partial?: boolean
          skipped?: number
          started_at?: string
          stored?: number
          unread_without_attachment?: number
        }
        Update: {
          created_at?: string
          error?: string | null
          fetched?: number
          finished_at?: string | null
          folder?: string | null
          id?: string
          ok?: boolean
          partial?: boolean
          skipped?: number
          started_at?: string
          stored?: number
          unread_without_attachment?: number
        }
        Relationships: []
      }
      mail_intake_senders: {
        Row: {
          active: boolean
          created_at: string
          id: string
          is_portal: boolean
          kind: string
          legal_entity_id: string | null
          note: string | null
          pattern: string
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          is_portal?: boolean
          kind?: string
          legal_entity_id?: string | null
          note?: string | null
          pattern: string
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          is_portal?: boolean
          kind?: string
          legal_entity_id?: string | null
          note?: string | null
          pattern?: string
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_intake_senders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      major_holidays: {
        Row: {
          capacity_cap: number | null
          close_time: string | null
          created_at: string
          holiday_date: string
          id: string
          last_order_date: string
          name: string
          note: string | null
          open_time: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity_cap?: number | null
          close_time?: string | null
          created_at?: string
          holiday_date: string
          id?: string
          last_order_date: string
          name: string
          note?: string | null
          open_time?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          capacity_cap?: number | null
          close_time?: string | null
          created_at?: string
          holiday_date?: string
          id?: string
          last_order_date?: string
          name?: string
          note?: string | null
          open_time?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "major_holidays_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "major_holidays_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "major_holidays_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      makrilltrade_articles_cache: {
        Row: {
          active: boolean
          article_id: string
          category: string | null
          default_price_ore: number
          name: string
          raw: Json | null
          sku: string | null
          synced_at: string
          unit: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          article_id: string
          category?: string | null
          default_price_ore?: number
          name: string
          raw?: Json | null
          sku?: string | null
          synced_at?: string
          unit?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          article_id?: string
          category?: string | null
          default_price_ore?: number
          name?: string
          raw?: Json | null
          sku?: string | null
          synced_at?: string
          unit?: string
          vat_rate?: number
        }
        Relationships: []
      }
      makrilltrade_batches_cache: {
        Row: {
          article_id: string
          batch_id: string
          best_before: string | null
          caught_at: string | null
          quantity_remaining: number
          raw: Json | null
          supplier_name: string | null
          synced_at: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          batch_id: string
          best_before?: string | null
          caught_at?: string | null
          quantity_remaining?: number
          raw?: Json | null
          supplier_name?: string | null
          synced_at?: string
          unit?: string
        }
        Update: {
          article_id?: string
          batch_id?: string
          best_before?: string | null
          caught_at?: string | null
          quantity_remaining?: number
          raw?: Json | null
          supplier_name?: string | null
          synced_at?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "makrilltrade_batches_cache_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "makrilltrade_articles_cache"
            referencedColumns: ["article_id"]
          },
        ]
      }
      manual_schedule_entries: {
        Row: {
          created_at: string
          departure_date: string
          departure_time: string
          id: string
          notes: string | null
          product_id: string
          quantity: number
          schedule_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          departure_date: string
          departure_time?: string
          id?: string
          notes?: string | null
          product_id: string
          quantity?: number
          schedule_type?: string
        }
        Update: {
          created_at?: string
          departure_date?: string
          departure_time?: string
          id?: string
          notes?: string | null
          product_id?: string
          quantity?: number
          schedule_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_schedule_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_schedule_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_stamp_audit: {
        Row: {
          after_entries: NonNullable<Json>
          after_work: NonNullable<Json>
          approval_status: string | null
          attest_update: Json | null
          before_entries: NonNullable<Json>
          before_work: NonNullable<Json>
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_comment: string | null
          email_sent_at: string | null
          employee_id: string
          employment_id: string | null
          entry_ids: string[]
          id: string
          legal_entity_id: string | null
          original_period_id: string | null
          paid_basis: NonNullable<Json>
          paid_period: boolean
          reason: string | null
          store_id: string | null
          transaction_id: number
          wage: NonNullable<Json>
          work_day: string
        }
        ComputedFields: never
        Insert: {
          after_entries?: NonNullable<Json>
          after_work?: NonNullable<Json>
          approval_status?: string | null
          attest_update?: Json | null
          before_entries?: NonNullable<Json>
          before_work?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_comment?: string | null
          email_sent_at?: string | null
          employee_id: string
          employment_id?: string | null
          entry_ids?: string[]
          id?: string
          legal_entity_id?: string | null
          original_period_id?: string | null
          paid_basis?: NonNullable<Json>
          paid_period?: boolean
          reason?: string | null
          store_id?: string | null
          transaction_id?: number
          wage?: NonNullable<Json>
          work_day: string
        }
        Update: {
          after_entries?: NonNullable<Json>
          after_work?: NonNullable<Json>
          approval_status?: string | null
          attest_update?: Json | null
          before_entries?: NonNullable<Json>
          before_work?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_comment?: string | null
          email_sent_at?: string | null
          employee_id?: string
          employment_id?: string | null
          entry_ids?: string[]
          id?: string
          legal_entity_id?: string | null
          original_period_id?: string | null
          paid_basis?: NonNullable<Json>
          paid_period?: boolean
          reason?: string | null
          store_id?: string | null
          transaction_id?: number
          wage?: NonNullable<Json>
          work_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_stamp_audit_original_period_id_fkey"
            columns: ["original_period_id"]
            isOneToOne: false
            referencedRelation: "payroll_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_stamp_payroll_requests: {
        Row: {
          audit_id: string | null
          created_at: string
          id: string
          legal_entity_id: string
          period: string
          result: Json | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          audit_id?: string | null
          created_at?: string
          id?: string
          legal_entity_id: string
          period: string
          result?: Json | null
          used_at?: string | null
        }
        Update: {
          audit_id?: string | null
          created_at?: string
          id?: string
          legal_entity_id?: string
          period?: string
          result?: Json | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_stamp_payroll_requests_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "manual_stamp_audit"
            referencedColumns: ["id"]
          },
        ]
      }
      map_geometry: {
        Row: {
          created_at: string
          floor_plan_id: string
          id: string
          kind: string
          label: string | null
          thickness: number
          updated_at: string
          x1: number
          x2: number
          y1: number
          y2: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          floor_plan_id: string
          id?: string
          kind?: string
          label?: string | null
          thickness?: number
          updated_at?: string
          x1: number
          x2: number
          y1: number
          y2: number
        }
        Update: {
          created_at?: string
          floor_plan_id?: string
          id?: string
          kind?: string
          label?: string | null
          thickness?: number
          updated_at?: string
          x1?: number
          x2?: number
          y1?: number
          y2?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_geometry_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      map_object_types: {
        Row: {
          active: boolean
          category: string
          color: string | null
          created_at: string
          default_height: number
          default_width: number
          icon: string | null
          id: string
          key: string
          name: string
          recommended_tasks: NonNullable<Json>
          shape: string
          sort_order: number
          supports_temperature: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          color?: string | null
          created_at?: string
          default_height?: number
          default_width?: number
          icon?: string | null
          id?: string
          key: string
          name: string
          recommended_tasks?: NonNullable<Json>
          shape?: string
          sort_order?: number
          supports_temperature?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          color?: string | null
          created_at?: string
          default_height?: number
          default_width?: number
          icon?: string | null
          id?: string
          key?: string
          name?: string
          recommended_tasks?: NonNullable<Json>
          shape?: string
          sort_order?: number
          supports_temperature?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      map_objects: {
        Row: {
          active: boolean
          area_sqm: number | null
          control_point_id: string | null
          created_at: string
          created_by: string | null
          floor_plan_id: string
          height: number
          id: string
          name: string
          note: string | null
          object_type_id: string
          rotation: number
          store_id: string
          updated_at: string
          width: number
          x: number
          y: number
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          area_sqm?: number | null
          control_point_id?: string | null
          created_at?: string
          created_by?: string | null
          floor_plan_id: string
          height?: number
          id?: string
          name: string
          note?: string | null
          object_type_id: string
          rotation?: number
          store_id: string
          updated_at?: string
          width?: number
          x?: number
          y?: number
          zone_id?: string | null
        }
        Update: {
          active?: boolean
          area_sqm?: number | null
          control_point_id?: string | null
          created_at?: string
          created_by?: string | null
          floor_plan_id?: string
          height?: number
          id?: string
          name?: string
          note?: string | null
          object_type_id?: string
          rotation?: number
          store_id?: string
          updated_at?: string
          width?: number
          x?: number
          y?: number
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "map_objects_control_point_id_fkey"
            columns: ["control_point_id"]
            isOneToOne: false
            referencedRelation: "control_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_objects_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_objects_object_type_id_fkey"
            columns: ["object_type_id"]
            isOneToOne: false
            referencedRelation: "map_object_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_objects_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "map_objects_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_objects_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "map_objects_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      map_pins: {
        Row: {
          area_height: number | null
          area_width: number | null
          area_x: number | null
          area_y: number | null
          assigned_name: string | null
          assigned_staff_id: string | null
          body: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          done_at: string | null
          done_by_name: string | null
          due_date: string | null
          floor_plan_id: string
          id: string
          kind: string
          map_object_id: string | null
          status: string
          store_id: string
          title: string
          updated_at: string
          x: number
          y: number
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          area_height?: number | null
          area_width?: number | null
          area_x?: number | null
          area_y?: number | null
          assigned_name?: string | null
          assigned_staff_id?: string | null
          body?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          done_at?: string | null
          done_by_name?: string | null
          due_date?: string | null
          floor_plan_id: string
          id?: string
          kind?: string
          map_object_id?: string | null
          status?: string
          store_id: string
          title: string
          updated_at?: string
          x: number
          y: number
          zone_id?: string | null
        }
        Update: {
          area_height?: number | null
          area_width?: number | null
          area_x?: number | null
          area_y?: number | null
          assigned_name?: string | null
          assigned_staff_id?: string | null
          body?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          done_at?: string | null
          done_by_name?: string | null
          due_date?: string | null
          floor_plan_id?: string
          id?: string
          kind?: string
          map_object_id?: string | null
          status?: string
          store_id?: string
          title?: string
          updated_at?: string
          x?: number
          y?: number
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "map_pins_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_pins_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_pins_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      map_settings: {
        Row: {
          center_latitude: number
          center_longitude: number
          id: string
          scale: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          center_latitude?: number
          center_longitude?: number
          id?: string
          scale?: number
          updated_at?: string
        }
        Update: {
          center_latitude?: number
          center_longitude?: number
          id?: string
          scale?: number
          updated_at?: string
        }
        Relationships: []
      }
      map_zone_connections: {
        Row: {
          active: boolean
          created_at: string
          distance_meters: number | null
          floor_plan_id: string | null
          from_zone_id: string
          id: string
          store_id: string
          to_zone_id: string
          updated_at: string
          walk_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          distance_meters?: number | null
          floor_plan_id?: string | null
          from_zone_id: string
          id?: string
          store_id: string
          to_zone_id: string
          updated_at?: string
          walk_seconds?: number | null
        }
        Update: {
          active?: boolean
          created_at?: string
          distance_meters?: number | null
          floor_plan_id?: string | null
          from_zone_id?: string
          id?: string
          store_id?: string
          to_zone_id?: string
          updated_at?: string
          walk_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "map_zone_connections_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_zone_connections_from_zone_id_fkey"
            columns: ["from_zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_zone_connections_to_zone_id_fkey"
            columns: ["to_zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      map_zones: {
        Row: {
          area_sqm: number | null
          color: string | null
          created_at: string
          description: string | null
          floor_plan_id: string
          height: number
          id: string
          name: string
          parent_zone_id: string | null
          points: Json | null
          sort_order: number
          store_id: string
          tags: string[]
          updated_at: string
          width: number
          x: number
          y: number
          zone_key: string | null
          zone_kind: string | null
        }
        ComputedFields: never
        Insert: {
          area_sqm?: number | null
          color?: string | null
          created_at?: string
          description?: string | null
          floor_plan_id: string
          height?: number
          id?: string
          name: string
          parent_zone_id?: string | null
          points?: Json | null
          sort_order?: number
          store_id: string
          tags?: string[]
          updated_at?: string
          width?: number
          x?: number
          y?: number
          zone_key?: string | null
          zone_kind?: string | null
        }
        Update: {
          area_sqm?: number | null
          color?: string | null
          created_at?: string
          description?: string | null
          floor_plan_id?: string
          height?: number
          id?: string
          name?: string
          parent_zone_id?: string | null
          points?: Json | null
          sort_order?: number
          store_id?: string
          tags?: string[]
          updated_at?: string
          width?: number
          x?: number
          y?: number
          zone_key?: string | null
          zone_kind?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "map_zones_floor_plan_id_fkey"
            columns: ["floor_plan_id"]
            isOneToOne: false
            referencedRelation: "floor_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_zones_parent_zone_id_fkey"
            columns: ["parent_zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_zones_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "map_zones_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_zones_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      margin_targets: {
        Row: {
          applies_to: string
          created_at: string
          id: string
          label: string | null
          legal_entity_id: string | null
          price_list: string
          region: string
          scale_warn_high: number
          scale_warn_low: number
          store_id: string | null
          target_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          created_at?: string
          id?: string
          label?: string | null
          legal_entity_id?: string | null
          price_list: string
          region: string
          scale_warn_high?: number
          scale_warn_low?: number
          store_id?: string | null
          target_pct: number
          updated_at?: string
        }
        Update: {
          applies_to?: string
          created_at?: string
          id?: string
          label?: string | null
          legal_entity_id?: string | null
          price_list?: string
          region?: string
          scale_warn_high?: number
          scale_warn_low?: number
          store_id?: string | null
          target_pct?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "margin_targets_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "margin_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "margin_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "margin_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      mcp_calls: {
        Row: {
          agent: string | null
          ai_uppgift_id: number | null
          args_summary: string | null
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          result: string
          tool: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent?: string | null
          ai_uppgift_id?: number | null
          args_summary?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          result: string
          tool: string
          user_id?: string | null
        }
        Update: {
          agent?: string | null
          ai_uppgift_id?: number | null
          args_summary?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          result?: string
          tool?: string
          user_id?: string | null
        }
        Relationships: []
      }
      meeting_protocol_items: {
        Row: {
          assigned_to: string | null
          calendar_event_id: string | null
          completed: boolean
          completion_note: string | null
          content: string
          deadline: string | null
          id: string
          protocol_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          calendar_event_id?: string | null
          completed?: boolean
          completion_note?: string | null
          content?: string
          deadline?: string | null
          id?: string
          protocol_id: string
          sort_order?: number
        }
        Update: {
          assigned_to?: string | null
          calendar_event_id?: string | null
          completed?: boolean
          completion_note?: string | null
          content?: string
          deadline?: string | null
          id?: string
          protocol_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "meeting_protocol_items_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_protocol_items_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_protocol_items_protocol_id_fkey"
            columns: ["protocol_id"]
            isOneToOne: false
            referencedRelation: "meeting_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_protocols: {
        Row: {
          attendees: string | null
          created_at: string
          id: string
          meeting_date: string
          notes: string | null
          portal: string
          store_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          attendees?: string | null
          created_at?: string
          id?: string
          meeting_date?: string
          notes?: string | null
          portal?: string
          store_id?: string | null
          title?: string
        }
        Update: {
          attendees?: string | null
          created_at?: string
          id?: string
          meeting_date?: string
          notes?: string | null
          portal?: string
          store_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_protocols_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "meeting_protocols_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_protocols_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      nightly_logout_runs: {
        Row: {
          created_at: string
          id: string
          message: string | null
          oauth_sessions_kept: number
          ran_at: string
          sessions_ended: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          oauth_sessions_kept?: number
          ran_at?: string
          sessions_ended?: number
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          oauth_sessions_kept?: number
          ran_at?: string
          sessions_ended?: number
          status?: string
        }
        Relationships: []
      }
      nimpos_product_map: {
        Row: {
          barcode: string | null
          created_at: string
          external_name: string | null
          external_sku: string | null
          id: string
          last_seen_at: string | null
          product_id: string | null
          unmatched_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          created_at?: string
          external_name?: string | null
          external_sku?: string | null
          id?: string
          last_seen_at?: string | null
          product_id?: string | null
          unmatched_count?: number
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          created_at?: string
          external_name?: string | null
          external_sku?: string | null
          id?: string
          last_seen_at?: string | null
          product_id?: string | null
          unmatched_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nimpos_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nimpos_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      nimpos_reconciliations: {
        Row: {
          business_date: string
          created_at: string
          external_count: number | null
          external_total_ore: number | null
          fetched_count: number
          id: string
          local_count: number
          local_total_ore: number
          message: string | null
          missing_external_ids: NonNullable<Json>
          status: string
          store_code: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_date: string
          created_at?: string
          external_count?: number | null
          external_total_ore?: number | null
          fetched_count?: number
          id?: string
          local_count?: number
          local_total_ore?: number
          message?: string | null
          missing_external_ids?: NonNullable<Json>
          status?: string
          store_code?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          business_date?: string
          created_at?: string
          external_count?: number | null
          external_total_ore?: number | null
          fetched_count?: number
          id?: string
          local_count?: number
          local_total_ore?: number
          message?: string | null
          missing_external_ids?: NonNullable<Json>
          status?: string
          store_code?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nimpos_reconciliations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "nimpos_reconciliations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nimpos_reconciliations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      nimpos_rejects: {
        Row: {
          created_at: string
          detail: string | null
          event_id: string | null
          id: string
          reason: string
          store_code: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          event_id?: string | null
          id?: string
          reason: string
          store_code?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          event_id?: string | null
          id?: string
          reason?: string
          store_code?: string | null
        }
        Relationships: []
      }
      nimpos_store_map: {
        Row: {
          active: boolean
          created_at: string
          id: string
          register_id: string | null
          store_code: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          register_id?: string | null
          store_code: string
          store_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          register_id?: string | null
          store_code?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nimpos_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "nimpos_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nimpos_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      nimpos_webhook_events: {
        Row: {
          attempts: number
          event_id: string
          event_type: string
          id: string
          last_error: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
          status: string
          store_code: string | null
          test_mode: boolean
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          event_id: string
          event_type?: string
          id?: string
          last_error?: string | null
          payload: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
          store_code?: string | null
          test_mode?: boolean
          transaction_id?: string | null
        }
        Update: {
          attempts?: number
          event_id?: string
          event_type?: string
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
          store_code?: string | null
          test_mode?: boolean
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nimpos_webhook_events_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pos_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          funds_received: boolean
          id: string
          investment_confirmed: boolean
          new_opportunity: boolean
          payout_approaching: boolean
          payout_completed: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          funds_received?: boolean
          id?: string
          investment_confirmed?: boolean
          new_opportunity?: boolean
          payout_approaching?: boolean
          payout_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          funds_received?: boolean
          id?: string
          investment_confirmed?: boolean
          new_opportunity?: boolean
          payout_approaching?: boolean
          payout_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_reads: {
        Row: {
          id: string
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notification_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_recipients: {
        Row: {
          active: boolean
          channel: string
          consent_at: string | null
          created_at: string
          id: string
          name: string
          phone_e164: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel?: string
          consent_at?: string | null
          created_at?: string
          id?: string
          name: string
          phone_e164: string
          store_id?: string | null
        }
        Update: {
          active?: boolean
          channel?: string
          consent_at?: string | null
          created_at?: string
          id?: string
          name?: string
          phone_e164?: string
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_recipients_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "notification_recipients_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_recipients_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          dedupe_key: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          message: string
          portal: string
          store_id: string | null
          target_page: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message: string
          portal?: string
          store_id?: string | null
          target_page: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dedupe_key?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message?: string
          portal?: string
          store_id?: string | null
          target_page?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      number_series: {
        Row: {
          created_at: string
          entity_key: string
          last_value: number
          padding: number
          prefix: string
          series_key: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_key?: string
          last_value?: number
          padding?: number
          prefix: string
          series_key: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          entity_key?: string
          last_value?: number
          padding?: number
          prefix?: string
          series_key?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      ob_windows: {
        Row: {
          agreement_source: string | null
          created_at: string
          day_kind: string
          end_time: string
          id: string
          is_active: boolean
          legal_entity_id: string | null
          name: string
          pct: number
          sort_order: number
          start_time: string
          updated_at: string
          valid_from: string
          valid_to: string | null
          version: number
          wage_code_id: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_source?: string | null
          created_at?: string
          day_kind: string
          end_time: string
          id?: string
          is_active?: boolean
          legal_entity_id?: string | null
          name: string
          pct: number
          sort_order?: number
          start_time: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
          version?: number
          wage_code_id?: string | null
        }
        Update: {
          agreement_source?: string | null
          created_at?: string
          day_kind?: string
          end_time?: string
          id?: string
          is_active?: boolean
          legal_entity_id?: string | null
          name?: string
          pct?: number
          sort_order?: number
          start_time?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
          version?: number
          wage_code_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ob_windows_wage_code_id_fkey"
            columns: ["wage_code_id"]
            isOneToOne: false
            referencedRelation: "wage_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_documents: {
        Row: {
          file_name: string
          file_size_bytes: number | null
          file_url: string
          id: string
          is_current: boolean
          offer_id: string
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          file_name: string
          file_size_bytes?: number | null
          file_url: string
          id?: string
          is_current?: boolean
          offer_id: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          file_name?: string
          file_size_bytes?: number | null
          file_url?: string
          id?: string
          is_current?: boolean
          offer_id?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offer_documents_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "trade_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      order_dispatch_temps: {
        Row: {
          chill_temp_c: number
          customer_order_id: string | null
          deviation_id: string | null
          frozen_temp_c: number | null
          id: string
          order_kind: string
          recorded_at: string
          recorded_by_name: string
          recorded_by_staff_id: string | null
          recorded_by_user: string | null
          shop_order_id: string | null
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          chill_temp_c: number
          customer_order_id?: string | null
          deviation_id?: string | null
          frozen_temp_c?: number | null
          id?: string
          order_kind: string
          recorded_at?: string
          recorded_by_name: string
          recorded_by_staff_id?: string | null
          recorded_by_user?: string | null
          shop_order_id?: string | null
          status: string
          store_id: string
        }
        Update: {
          chill_temp_c?: number
          customer_order_id?: string | null
          deviation_id?: string | null
          frozen_temp_c?: number | null
          id?: string
          order_kind?: string
          recorded_at?: string
          recorded_by_name?: string
          recorded_by_staff_id?: string | null
          recorded_by_user?: string | null
          shop_order_id?: string | null
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_dispatch_temps_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_dispatch_temps_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      page_visits: {
        Row: {
          id: string
          page_title: string | null
          path: string
          portal: string | null
          session_id: string | null
          staff_id: string | null
          user_id: string
          visited_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          page_title?: string | null
          path: string
          portal?: string | null
          session_id?: string | null
          staff_id?: string | null
          user_id: string
          visited_at?: string
        }
        Update: {
          id?: string
          page_title?: string | null
          path?: string
          portal?: string | null
          session_id?: string | null
          staff_id?: string | null
          user_id?: string
          visited_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_visits_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "user_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "page_visits_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "page_visits_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_cards: {
        Row: {
          active: boolean
          bank: string | null
          card_brand: string | null
          card_holder: string | null
          card_kind: string
          card_last4: string
          created_at: string
          id: string
          label: string | null
          staff_id: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bank?: string | null
          card_brand?: string | null
          card_holder?: string | null
          card_kind?: string
          card_last4: string
          created_at?: string
          id?: string
          label?: string | null
          staff_id?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          bank?: string | null
          card_brand?: string | null
          card_holder?: string | null
          card_kind?: string
          card_last4?: string
          created_at?: string
          id?: string
          label?: string | null
          staff_id?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_cards_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_cards_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_cards_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "payment_cards_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_cards_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      payment_events: {
        Row: {
          admin_user_id: string | null
          created_at: string
          event_type: string
          id: string
          notes: string | null
          pledge_id: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          notes?: string | null
          pledge_id: string
        }
        Update: {
          admin_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          notes?: string | null
          pledge_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_pledge_id_fkey"
            columns: ["pledge_id"]
            isOneToOne: false
            referencedRelation: "pledges"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          callback_identifier: string | null
          created_at: string
          date_paid: string | null
          error_code: string | null
          id: string
          payment_ref: string
          phone: string | null
          status: string
          store_id: string | null
          updated_at: string
          verification_ref: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          callback_identifier?: string | null
          created_at?: string
          date_paid?: string | null
          error_code?: string | null
          id?: string
          payment_ref: string
          phone?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          verification_ref?: string | null
        }
        Update: {
          amount?: number
          callback_identifier?: string | null
          created_at?: string
          date_paid?: string | null
          error_code?: string | null
          id?: string
          payment_ref?: string
          phone?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          verification_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      payroll_deductions: {
        Row: {
          active: boolean
          amount: number
          amount_period: string
          consent_document_ref: string | null
          created_at: string
          deduction_type: string
          employee_id: string
          employment_id: string | null
          enforcement_reference: string | null
          id: string
          legal_basis: string | null
          legal_entity_id: string
          notes: string | null
          protected_amount: number | null
          store_id: string | null
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount?: number
          amount_period?: string
          consent_document_ref?: string | null
          created_at?: string
          deduction_type: string
          employee_id: string
          employment_id?: string | null
          enforcement_reference?: string | null
          id?: string
          legal_basis?: string | null
          legal_entity_id: string
          notes?: string | null
          protected_amount?: number | null
          store_id?: string | null
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          active?: boolean
          amount?: number
          amount_period?: string
          consent_document_ref?: string | null
          created_at?: string
          deduction_type?: string
          employee_id?: string
          employment_id?: string | null
          enforcement_reference?: string | null
          id?: string
          legal_basis?: string | null
          legal_entity_id?: string
          notes?: string | null
          protected_amount?: number | null
          store_id?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      payroll_export_lines: {
        Row: {
          correction_period: string | null
          created_at: string
          employee_id: string
          export_id: string
          extra_minutes: number
          id: string
          ob_100_minutes: number
          ob_50_minutes: number
          ob_70_minutes: number
          overtime_minutes: number
          regular_minutes: number
          source_snapshot: NonNullable<Json>
          wage_code_missing: boolean
          work_site_id: string | null
        }
        ComputedFields: never
        Insert: {
          correction_period?: string | null
          created_at?: string
          employee_id: string
          export_id: string
          extra_minutes?: number
          id?: string
          ob_100_minutes?: number
          ob_50_minutes?: number
          ob_70_minutes?: number
          overtime_minutes?: number
          regular_minutes?: number
          source_snapshot?: NonNullable<Json>
          wage_code_missing?: boolean
          work_site_id?: string | null
        }
        Update: {
          correction_period?: string | null
          created_at?: string
          employee_id?: string
          export_id?: string
          extra_minutes?: number
          id?: string
          ob_100_minutes?: number
          ob_50_minutes?: number
          ob_70_minutes?: number
          overtime_minutes?: number
          regular_minutes?: number
          source_snapshot?: NonNullable<Json>
          wage_code_missing?: boolean
          work_site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_export_lines_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_export_lines_export_id_fkey"
            columns: ["export_id"]
            isOneToOne: false
            referencedRelation: "payroll_exports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_export_lines_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_export_log: {
        Row: {
          created_at: string
          created_by: string | null
          error_message: string | null
          fortnox_result_id: string | null
          http_status: number | null
          id: string
          legal_entity_id: string
          payload: NonNullable<Json>
          payroll_period_id: string
          request_key: string | null
          response_payload: Json | null
          retry_count: number
          status: string
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          fortnox_result_id?: string | null
          http_status?: number | null
          id?: string
          legal_entity_id: string
          payload?: NonNullable<Json>
          payroll_period_id: string
          request_key?: string | null
          response_payload?: Json | null
          retry_count?: number
          status?: string
          transaction_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          fortnox_result_id?: string | null
          http_status?: number | null
          id?: string
          legal_entity_id?: string
          payload?: NonNullable<Json>
          payroll_period_id?: string
          request_key?: string | null
          response_payload?: Json | null
          retry_count?: number
          status?: string
          transaction_type?: string
        }
        Relationships: []
      }
      payroll_exports: {
        Row: {
          blocked_reason: string | null
          created_at: string
          exported_at: string | null
          exported_by: string | null
          fortnox_reference: string | null
          id: string
          legal_entity_id: string | null
          period_end: string
          period_start: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_reason?: string | null
          created_at?: string
          exported_at?: string | null
          exported_by?: string | null
          fortnox_reference?: string | null
          id?: string
          legal_entity_id?: string | null
          period_end: string
          period_start: string
          status?: string
          updated_at?: string
        }
        Update: {
          blocked_reason?: string | null
          created_at?: string
          exported_at?: string | null
          exported_by?: string | null
          fortnox_reference?: string | null
          id?: string
          legal_entity_id?: string | null
          period_end?: string
          period_start?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_holidays: {
        Row: {
          country_code: string
          created_at: string
          holiday_date: string
          id: string
          is_major_holiday: boolean
          name: string
          note: string | null
          treated_as: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          holiday_date: string
          id?: string
          is_major_holiday?: boolean
          name: string
          note?: string | null
          treated_as?: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          holiday_date?: string
          id?: string
          is_major_holiday?: boolean
          name?: string
          note?: string | null
          treated_as?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_lines: {
        Row: {
          contribution_rate: number | null
          correction_action: string
          cost_center: string | null
          created_at: string
          employee_id: string
          employment_id: string | null
          export_status: string
          extent_pct: number | null
          fortnox_transaction_id: string | null
          id: string
          legal_entity_id: string
          line_date: string
          line_key: string | null
          line_type: string
          note: string | null
          period_id: string
          preliminary_cost: number | null
          quantity: number
          source_ref: string | null
          source_type: string | null
          store_id: string | null
          unit_amount: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contribution_rate?: number | null
          correction_action?: string
          cost_center?: string | null
          created_at?: string
          employee_id: string
          employment_id?: string | null
          export_status?: string
          extent_pct?: number | null
          fortnox_transaction_id?: string | null
          id?: string
          legal_entity_id: string
          line_date: string
          line_key?: string | null
          line_type: string
          note?: string | null
          period_id: string
          preliminary_cost?: number | null
          quantity?: number
          source_ref?: string | null
          source_type?: string | null
          store_id?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Update: {
          contribution_rate?: number | null
          correction_action?: string
          cost_center?: string | null
          created_at?: string
          employee_id?: string
          employment_id?: string | null
          export_status?: string
          extent_pct?: number | null
          fortnox_transaction_id?: string | null
          id?: string
          legal_entity_id?: string
          line_date?: string
          line_key?: string | null
          line_type?: string
          note?: string | null
          period_id?: string
          preliminary_cost?: number | null
          quantity?: number
          source_ref?: string | null
          source_type?: string | null
          store_id?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      payroll_periods: {
        Row: {
          computed_at: string | null
          correction_reason: string | null
          created_at: string
          exported_at: string | null
          exported_by: string | null
          forced: boolean
          forced_at: string | null
          forced_by: string | null
          forced_reason: string | null
          fortnox_batch_ref: string | null
          id: string
          legal_entity_id: string
          locked_at: string | null
          locked_by: string | null
          period: string
          period_end: string | null
          period_start: string | null
          reviewed_at: string | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string | null
          correction_reason?: string | null
          created_at?: string
          exported_at?: string | null
          exported_by?: string | null
          forced?: boolean
          forced_at?: string | null
          forced_by?: string | null
          forced_reason?: string | null
          fortnox_batch_ref?: string | null
          id?: string
          legal_entity_id: string
          locked_at?: string | null
          locked_by?: string | null
          period: string
          period_end?: string | null
          period_start?: string | null
          reviewed_at?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          computed_at?: string | null
          correction_reason?: string | null
          created_at?: string
          exported_at?: string | null
          exported_by?: string | null
          forced?: boolean
          forced_at?: string | null
          forced_by?: string | null
          forced_reason?: string | null
          fortnox_batch_ref?: string | null
          id?: string
          legal_entity_id?: string
          locked_at?: string | null
          locked_by?: string | null
          period?: string
          period_end?: string | null
          period_start?: string | null
          reviewed_at?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_policies: {
        Row: {
          agreement_area: string
          benefit_rules: NonNullable<Json>
          created_at: string
          holiday_rules: NonNullable<Json>
          id: string
          legal_entity_id: string
          no_ob_and_overtime_overlap: boolean
          notes: string | null
          ob_levels: NonNullable<Json>
          overtime_rules: NonNullable<Json>
          policy_name: string
          updated_at: string
          vacation_reserve_pct: number
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_area?: string
          benefit_rules?: NonNullable<Json>
          created_at?: string
          holiday_rules?: NonNullable<Json>
          id?: string
          legal_entity_id: string
          no_ob_and_overtime_overlap?: boolean
          notes?: string | null
          ob_levels?: NonNullable<Json>
          overtime_rules?: NonNullable<Json>
          policy_name: string
          updated_at?: string
          vacation_reserve_pct?: number
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          agreement_area?: string
          benefit_rules?: NonNullable<Json>
          created_at?: string
          holiday_rules?: NonNullable<Json>
          id?: string
          legal_entity_id?: string
          no_ob_and_overtime_overlap?: boolean
          notes?: string | null
          ob_levels?: NonNullable<Json>
          overtime_rules?: NonNullable<Json>
          policy_name?: string
          updated_at?: string
          vacation_reserve_pct?: number
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      payroll_retro_adjustments: {
        Row: {
          amount_diff: number
          audit_id: string
          break_after: number
          break_before: number
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_comment: string | null
          email_sent_at: string | null
          employee_id: string
          employment_id: string | null
          entry_ids: string[]
          hours_after: number
          hours_before: number
          hours_diff: number
          id: string
          included_period_id: string | null
          legal_entity_id: string
          note: string
          ob_diff: NonNullable<Json>
          original_period_id: string
          reason: string | null
          status: string
          store_id: string | null
          wage_basis: NonNullable<Json>
          work_day: string
        }
        ComputedFields: never
        Insert: {
          amount_diff?: number
          audit_id: string
          break_after?: number
          break_before?: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_comment?: string | null
          email_sent_at?: string | null
          employee_id: string
          employment_id?: string | null
          entry_ids?: string[]
          hours_after?: number
          hours_before?: number
          hours_diff?: number
          id?: string
          included_period_id?: string | null
          legal_entity_id: string
          note: string
          ob_diff?: NonNullable<Json>
          original_period_id: string
          reason?: string | null
          status?: string
          store_id?: string | null
          wage_basis?: NonNullable<Json>
          work_day: string
        }
        Update: {
          amount_diff?: number
          audit_id?: string
          break_after?: number
          break_before?: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_comment?: string | null
          email_sent_at?: string | null
          employee_id?: string
          employment_id?: string | null
          entry_ids?: string[]
          hours_after?: number
          hours_before?: number
          hours_diff?: number
          id?: string
          included_period_id?: string | null
          legal_entity_id?: string
          note?: string
          ob_diff?: NonNullable<Json>
          original_period_id?: string
          reason?: string | null
          status?: string
          store_id?: string | null
          wage_basis?: NonNullable<Json>
          work_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_retro_adjustments_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: true
            referencedRelation: "manual_stamp_audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_retro_adjustments_employment_id_fkey"
            columns: ["employment_id"]
            isOneToOne: false
            referencedRelation: "employments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_retro_adjustments_included_period_id_fkey"
            columns: ["included_period_id"]
            isOneToOne: false
            referencedRelation: "payroll_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_retro_adjustments_original_period_id_fkey"
            columns: ["original_period_id"]
            isOneToOne: false
            referencedRelation: "payroll_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_retro_decisions: {
        Row: {
          adjustment_id: string
          comment: string | null
          decided_at: string
          decided_by: string
          decision: string
          id: string
        }
        ComputedFields: never
        Insert: {
          adjustment_id: string
          comment?: string | null
          decided_at?: string
          decided_by: string
          decision: string
          id?: string
        }
        Update: {
          adjustment_id?: string
          comment?: string | null
          decided_at?: string
          decided_by?: string
          decision?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_retro_decisions_adjustment_id_fkey"
            columns: ["adjustment_id"]
            isOneToOne: false
            referencedRelation: "payroll_retro_adjustments"
            referencedColumns: ["id"]
          },
        ]
      }
      period_locks: {
        Row: {
          id: string
          legal_entity_id: string | null
          locked_at: string
          locked_by: string | null
          period: string
          store_id: string
          unlock_reason: string | null
          unlocked_at: string | null
          unlocked_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          legal_entity_id?: string | null
          locked_at?: string
          locked_by?: string | null
          period: string
          store_id: string
          unlock_reason?: string | null
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Update: {
          id?: string
          legal_entity_id?: string | null
          locked_at?: string
          locked_by?: string | null
          period?: string
          store_id?: string
          unlock_reason?: string | null
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "period_locks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "period_locks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_locks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pk_connections: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          legal_entity_id: string | null
          secret_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          legal_entity_id?: string | null
          secret_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          legal_entity_id?: string | null
          secret_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_connections_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      pk_costgroups: {
        Row: {
          connection_id: string
          id: string
          is_company_group: boolean
          match_confidence: string | null
          name: string | null
          raw: Json | null
          short_identifier: number | null
          store_id: string | null
          store_id_manual: boolean
          synced_at: string
          url: string
          workplace_url: string | null
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          id?: string
          is_company_group?: boolean
          match_confidence?: string | null
          name?: string | null
          raw?: Json | null
          short_identifier?: number | null
          store_id?: string | null
          store_id_manual?: boolean
          synced_at?: string
          url: string
          workplace_url?: string | null
        }
        Update: {
          connection_id?: string
          id?: string
          is_company_group?: boolean
          match_confidence?: string | null
          name?: string | null
          raw?: Json | null
          short_identifier?: number | null
          store_id?: string | null
          store_id_manual?: boolean
          synced_at?: string
          url?: string
          workplace_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_costgroups_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pk_logged_times: {
        Row: {
          breaks: Json | null
          breaks_duration_sec: number
          comment: string | null
          company_url: string | null
          connection_id: string
          cost: number | null
          costgroup_name: string | null
          costgroup_url: string | null
          estimated_salary: number | null
          first_seen_at: string
          guest_id_masked: string | null
          guest_name: string | null
          id: string
          identifier: string | null
          is_canceled: boolean
          is_guest: boolean
          last_synced_at: string
          raw: Json | null
          real_start: string | null
          real_stop: string | null
          shift_salary: number | null
          staff_url: string | null
          start: string | null
          stop: string | null
          url: string
          work_period_url: string | null
          work_time_sec: number | null
          workplace_url: string | null
        }
        ComputedFields: never
        Insert: {
          breaks?: Json | null
          breaks_duration_sec?: number
          comment?: string | null
          company_url?: string | null
          connection_id: string
          cost?: number | null
          costgroup_name?: string | null
          costgroup_url?: string | null
          estimated_salary?: number | null
          first_seen_at?: string
          guest_id_masked?: string | null
          guest_name?: string | null
          id?: string
          identifier?: string | null
          is_canceled?: boolean
          is_guest?: boolean
          last_synced_at?: string
          raw?: Json | null
          real_start?: string | null
          real_stop?: string | null
          shift_salary?: number | null
          staff_url?: string | null
          start?: string | null
          stop?: string | null
          url: string
          work_period_url?: string | null
          work_time_sec?: number | null
          workplace_url?: string | null
        }
        Update: {
          breaks?: Json | null
          breaks_duration_sec?: number
          comment?: string | null
          company_url?: string | null
          connection_id?: string
          cost?: number | null
          costgroup_name?: string | null
          costgroup_url?: string | null
          estimated_salary?: number | null
          first_seen_at?: string
          guest_id_masked?: string | null
          guest_name?: string | null
          id?: string
          identifier?: string | null
          is_canceled?: boolean
          is_guest?: boolean
          last_synced_at?: string
          raw?: Json | null
          real_start?: string | null
          real_stop?: string | null
          shift_salary?: number | null
          staff_url?: string | null
          start?: string | null
          stop?: string | null
          url?: string
          work_period_url?: string | null
          work_time_sec?: number | null
          workplace_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_logged_times_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_staff: {
        Row: {
          confirmed: boolean | null
          connection_id: string
          default_cost_group: string | null
          email: string | null
          employee_id: string | null
          employee_id_manual: boolean
          employment_number: string | null
          first_name: string | null
          group_name: string | null
          group_url: string | null
          id: string
          is_active_employment: boolean
          last_name: string | null
          mobile_phone: string | null
          pk_id: number | null
          pnr_encrypted: string | null
          pnr_masked: string | null
          raw: Json | null
          registration_date: string | null
          synced_at: string
          url: string
          workplace_url: string | null
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean | null
          connection_id: string
          default_cost_group?: string | null
          email?: string | null
          employee_id?: string | null
          employee_id_manual?: boolean
          employment_number?: string | null
          first_name?: string | null
          group_name?: string | null
          group_url?: string | null
          id?: string
          is_active_employment?: boolean
          last_name?: string | null
          mobile_phone?: string | null
          pk_id?: number | null
          pnr_encrypted?: string | null
          pnr_masked?: string | null
          raw?: Json | null
          registration_date?: string | null
          synced_at?: string
          url: string
          workplace_url?: string | null
        }
        Update: {
          confirmed?: boolean | null
          connection_id?: string
          default_cost_group?: string | null
          email?: string | null
          employee_id?: string | null
          employee_id_manual?: boolean
          employment_number?: string | null
          first_name?: string | null
          group_name?: string | null
          group_url?: string | null
          id?: string
          is_active_employment?: boolean
          last_name?: string | null
          mobile_phone?: string | null
          pk_id?: number | null
          pnr_encrypted?: string | null
          pnr_masked?: string | null
          raw?: Json | null
          registration_date?: string | null
          synced_at?: string
          url?: string
          workplace_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_staff_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_staff_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_staff_employments: {
        Row: {
          connection_id: string
          end: string | null
          fixed_cost_per_day: number | null
          hourly_salary: number | null
          id: string
          monthly_salary: number | null
          raw: Json | null
          salary_type: string | null
          service_grade: number | null
          staff_url: string
          start: string
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          end?: string | null
          fixed_cost_per_day?: number | null
          hourly_salary?: number | null
          id?: string
          monthly_salary?: number | null
          raw?: Json | null
          salary_type?: string | null
          service_grade?: number | null
          staff_url: string
          start: string
          synced_at?: string
        }
        Update: {
          connection_id?: string
          end?: string | null
          fixed_cost_per_day?: number | null
          hourly_salary?: number | null
          id?: string
          monthly_salary?: number | null
          raw?: Json | null
          salary_type?: string | null
          service_grade?: number | null
          staff_url?: string
          start?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_staff_employments_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_sync_log: {
        Row: {
          connection_id: string | null
          created_at: string
          error: string | null
          id: string
          pages: number
          resource: string
          status: string
          upserts: number
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          pages?: number
          resource: string
          status: string
          upserts?: number
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          pages?: number
          resource?: string
          status?: string
          upserts?: number
        }
        Relationships: [
          {
            foreignKeyName: "pk_sync_log_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_sync_state: {
        Row: {
          connection_id: string
          last_error: string | null
          last_run_at: string | null
          last_status: string | null
          records_upserted: number
          resource: string
          sync_cursor: string | null
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          records_upserted?: number
          resource: string
          sync_cursor?: string | null
        }
        Update: {
          connection_id?: string
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          records_upserted?: number
          resource?: string
          sync_cursor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_sync_state_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_time_imports: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision: string | null
          employee_id: string | null
          entry_ids: string[]
          fingerprint: string | null
          hours: number | null
          identifier: string | null
          imported_start: string | null
          imported_stop: string | null
          in_entry_id: string | null
          message: string | null
          moved_from_admin: boolean
          own_in_id: string | null
          own_minutes: number | null
          own_start: string | null
          own_stop: string | null
          own_ut_id: string | null
          pending: Json | null
          pk_logged_time_id: string
          pk_minutes: number | null
          pk_start: string | null
          pk_stop: string | null
          status: string
          store_id: string | null
          updated_at: string
          ut_entry_id: string | null
          work_date: string | null
          work_site_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          employee_id?: string | null
          entry_ids?: string[]
          fingerprint?: string | null
          hours?: number | null
          identifier?: string | null
          imported_start?: string | null
          imported_stop?: string | null
          in_entry_id?: string | null
          message?: string | null
          moved_from_admin?: boolean
          own_in_id?: string | null
          own_minutes?: number | null
          own_start?: string | null
          own_stop?: string | null
          own_ut_id?: string | null
          pending?: Json | null
          pk_logged_time_id: string
          pk_minutes?: number | null
          pk_start?: string | null
          pk_stop?: string | null
          status: string
          store_id?: string | null
          updated_at?: string
          ut_entry_id?: string | null
          work_date?: string | null
          work_site_id?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: string | null
          employee_id?: string | null
          entry_ids?: string[]
          fingerprint?: string | null
          hours?: number | null
          identifier?: string | null
          imported_start?: string | null
          imported_stop?: string | null
          in_entry_id?: string | null
          message?: string | null
          moved_from_admin?: boolean
          own_in_id?: string | null
          own_minutes?: number | null
          own_start?: string | null
          own_stop?: string | null
          own_ut_id?: string | null
          pending?: Json | null
          pk_logged_time_id?: string
          pk_minutes?: number | null
          pk_start?: string | null
          pk_stop?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          ut_entry_id?: string | null
          work_date?: string | null
          work_site_id?: string | null
        }
        Relationships: []
      }
      pk_work_periods: {
        Row: {
          additional_salaries: Json | null
          breaks: Json | null
          connection_id: string
          costgroup_name: string | null
          costgroup_url: string | null
          date: string | null
          description: string | null
          end: string | null
          end_time: string | null
          estimated_cost: number | null
          first_seen_at: string
          id: string
          is_deleted: boolean
          is_published: boolean
          last_synced_at: string
          period_color: string | null
          period_name: string | null
          period_url: string | null
          raw: Json | null
          staff_name: string | null
          staff_url: string | null
          start: string | null
          start_time: string | null
          url: string
          workplace_url: string | null
        }
        ComputedFields: never
        Insert: {
          additional_salaries?: Json | null
          breaks?: Json | null
          connection_id: string
          costgroup_name?: string | null
          costgroup_url?: string | null
          date?: string | null
          description?: string | null
          end?: string | null
          end_time?: string | null
          estimated_cost?: number | null
          first_seen_at?: string
          id?: string
          is_deleted?: boolean
          is_published?: boolean
          last_synced_at?: string
          period_color?: string | null
          period_name?: string | null
          period_url?: string | null
          raw?: Json | null
          staff_name?: string | null
          staff_url?: string | null
          start?: string | null
          start_time?: string | null
          url: string
          workplace_url?: string | null
        }
        Update: {
          additional_salaries?: Json | null
          breaks?: Json | null
          connection_id?: string
          costgroup_name?: string | null
          costgroup_url?: string | null
          date?: string | null
          description?: string | null
          end?: string | null
          end_time?: string | null
          estimated_cost?: number | null
          first_seen_at?: string
          id?: string
          is_deleted?: boolean
          is_published?: boolean
          last_synced_at?: string
          period_color?: string | null
          period_name?: string | null
          period_url?: string | null
          raw?: Json | null
          staff_name?: string | null
          staff_url?: string | null
          start?: string | null
          start_time?: string | null
          url?: string
          workplace_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_work_periods_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_workplaces: {
        Row: {
          company_url: string | null
          connection_id: string
          id: string
          is_missing_since: string | null
          name: string | null
          raw: Json | null
          short_identifier: number | null
          store_id: string | null
          store_id_manual: boolean
          synced_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          company_url?: string | null
          connection_id: string
          id?: string
          is_missing_since?: string | null
          name?: string | null
          raw?: Json | null
          short_identifier?: number | null
          store_id?: string | null
          store_id_manual?: boolean
          synced_at?: string
          url: string
        }
        Update: {
          company_url?: string | null
          connection_id?: string
          id?: string
          is_missing_since?: string | null
          name?: string | null
          raw?: Json | null
          short_identifier?: number | null
          store_id?: string | null
          store_id_manual?: boolean
          synced_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_workplaces_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_workplaces_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pk_workplaces_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_workplaces_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pledges: {
        Row: {
          amount: number
          created_at: string
          id: string
          offer_id: string
          payment_reference: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          offer_id: string
          payment_reference?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          offer_id?: string
          payment_reference?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pledges_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "trade_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      pnr_access_log: {
        Row: {
          accessed_by: string | null
          created_at: string
          employee_id: string | null
          id: string
          inspector_session_id: string | null
          legal_entity_id: string | null
          period_from: string | null
          period_to: string | null
          reason: string | null
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_by?: string | null
          created_at?: string
          employee_id?: string | null
          id?: string
          inspector_session_id?: string | null
          legal_entity_id?: string | null
          period_from?: string | null
          period_to?: string | null
          reason?: string | null
          store_id?: string | null
        }
        Update: {
          accessed_by?: string | null
          created_at?: string
          employee_id?: string | null
          id?: string
          inspector_session_id?: string | null
          legal_entity_id?: string | null
          period_from?: string | null
          period_to?: string | null
          reason?: string | null
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pnr_access_log_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pnr_access_log_inspector_session_id_fkey"
            columns: ["inspector_session_id"]
            isOneToOne: false
            referencedRelation: "inspector_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pnr_access_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pnr_access_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pnr_access_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pnr_key_years: {
        Row: {
          beskattningsar: number
          is_active: boolean
          note: string | null
          rotated_at: string
          rotated_by: string | null
          vault_secret_name: string
        }
        ComputedFields: never
        Insert: {
          beskattningsar: number
          is_active?: boolean
          note?: string | null
          rotated_at?: string
          rotated_by?: string | null
          vault_secret_name: string
        }
        Update: {
          beskattningsar?: number
          is_active?: boolean
          note?: string | null
          rotated_at?: string
          rotated_by?: string | null
          vault_secret_name?: string
        }
        Relationships: []
      }
      portal_settings: {
        Row: {
          display_name: string | null
          logo_url: string | null
          portal_name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          logo_url?: string | null
          portal_name: string
          updated_at?: string | null
        }
        Update: {
          display_name?: string | null
          logo_url?: string | null
          portal_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      pos_audit_log: {
        Row: {
          action: string
          actor_cashier_id: string | null
          after_data: Json | null
          before_data: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_cashier_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          occurred_at?: string
        }
        Update: {
          action?: string
          actor_cashier_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          occurred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_audit_log_actor_cashier_id_fkey"
            columns: ["actor_cashier_id"]
            isOneToOne: false
            referencedRelation: "pos_cashiers"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_cashiers: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          id: string
          pin_hash: string
          role: string
          staff_id: string | null
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          id?: string
          pin_hash: string
          role?: string
          staff_id?: string | null
          store_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          id?: string
          pin_hash?: string
          role?: string
          staff_id?: string | null
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pos_cashiers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_cashiers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_cashiers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_cashiers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_cashiers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_grand_totals: {
        Row: {
          gt_net: number | null
          gt_returns: number
          gt_sales: number
          receipt_count: number
          register_id: string
          training_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gt_net?: never
          gt_returns?: number
          gt_sales?: number
          receipt_count?: number
          register_id: string
          training_count?: number
          updated_at?: string
        }
        Update: {
          gt_net?: never
          gt_returns?: number
          gt_sales?: number
          receipt_count?: number
          register_id?: string
          training_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_grand_totals_register_id_fkey"
            columns: ["register_id"]
            isOneToOne: true
            referencedRelation: "pos_registers"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_journal: {
        Row: {
          created_at: string
          event_time: string
          event_type: string
          hash: string
          legal_entity_id: string
          origin: string
          payload: NonNullable<Json>
          prev_hash: string
          receipt_id: string | null
          register_id: string
          sequence_no: number
          session_id: string | null
          software_version: string
          staff_id: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_time?: string
          event_type: string
          hash: string
          legal_entity_id: string
          origin?: string
          payload: NonNullable<Json>
          prev_hash: string
          receipt_id?: string | null
          register_id: string
          sequence_no: number
          session_id?: string | null
          software_version: string
          staff_id?: string | null
          store_id: string
        }
        Update: {
          created_at?: string
          event_time?: string
          event_type?: string
          hash?: string
          legal_entity_id?: string
          origin?: string
          payload?: NonNullable<Json>
          prev_hash?: string
          receipt_id?: string | null
          register_id?: string
          sequence_no?: number
          session_id?: string | null
          software_version?: string
          staff_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_journal_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "pos_journal_register_id_fkey"
            columns: ["register_id"]
            isOneToOne: false
            referencedRelation: "pos_registers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_journal_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_markdown_rules: {
        Row: {
          active: boolean
          category_id: string | null
          country_code: string
          created_at: string
          hours_before: number | null
          id: string
          percent_off: number
          trigger_type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id?: string | null
          country_code: string
          created_at?: string
          hours_before?: number | null
          id?: string
          percent_off: number
          trigger_type: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          country_code?: string
          created_at?: string
          hours_before?: number | null
          id?: string
          percent_off?: number
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_markdown_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_price_list_items: {
        Row: {
          price_inc_vat: number
          price_list_id: string
          product_id: string
          published_at: string
          published_by: string | null
          valid_from: string
          vat_category: string
        }
        ComputedFields: never
        Insert: {
          price_inc_vat: number
          price_list_id: string
          product_id: string
          published_at?: string
          published_by?: string | null
          valid_from?: string
          vat_category?: string
        }
        Update: {
          price_inc_vat?: number
          price_list_id?: string
          product_id?: string
          published_at?: string
          published_by?: string | null
          valid_from?: string
          vat_category?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "pos_price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_price_lists: {
        Row: {
          country_code: string
          created_at: string
          currency_code: string
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          country_code: string
          created_at?: string
          currency_code: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          country_code?: string
          created_at?: string
          currency_code?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      pos_products: {
        Row: {
          active: boolean
          article_sku: string | null
          barcode: string | null
          category: string
          created_at: string
          erp_id: string | null
          id: string
          image_url: string | null
          name: string
          price_ore: number
          sku: string
          sort_order: number
          unit_type: string
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          article_sku?: string | null
          barcode?: string | null
          category: string
          created_at?: string
          erp_id?: string | null
          id?: string
          image_url?: string | null
          name: string
          price_ore?: number
          sku: string
          sort_order?: number
          unit_type?: string
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          article_sku?: string | null
          barcode?: string | null
          category?: string
          created_at?: string
          erp_id?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price_ore?: number
          sku?: string
          sort_order?: number
          unit_type?: string
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_products_article_sku_fkey"
            columns: ["article_sku"]
            isOneToOne: false
            referencedRelation: "makrilltrade_articles_cache"
            referencedColumns: ["sku"]
          },
          {
            foreignKeyName: "pos_products_erp_id_fkey"
            columns: ["erp_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_products_erp_id_fkey"
            columns: ["erp_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_regions: {
        Row: {
          cash_rounding: number
          country_code: string
          created_at: string
          currency_code: string
          id: string
          locale: string
          name: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          cash_rounding?: number
          country_code: string
          created_at?: string
          currency_code: string
          id?: string
          locale: string
          name: string
          timezone: string
        }
        Update: {
          cash_rounding?: number
          country_code?: string
          created_at?: string
          currency_code?: string
          id?: string
          locale?: string
          name?: string
          timezone?: string
        }
        Relationships: []
      }
      pos_registers: {
        Row: {
          created_at: string
          fiscal_device_ref: string | null
          id: string
          is_active: boolean
          journal_last_hash: string | null
          journal_seq: number
          journal_writer: string
          legal_entity_id: string
          name: string | null
          register_number: string
          register_token_hash: string | null
          software_version: string
          store_id: string
          updated_at: string
          worldline_terminal_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fiscal_device_ref?: string | null
          id?: string
          is_active?: boolean
          journal_last_hash?: string | null
          journal_seq?: number
          journal_writer?: string
          legal_entity_id: string
          name?: string | null
          register_number: string
          register_token_hash?: string | null
          software_version?: string
          store_id: string
          updated_at?: string
          worldline_terminal_id?: string | null
        }
        Update: {
          created_at?: string
          fiscal_device_ref?: string | null
          id?: string
          is_active?: boolean
          journal_last_hash?: string | null
          journal_seq?: number
          journal_writer?: string
          legal_entity_id?: string
          name?: string | null
          register_number?: string
          register_token_hash?: string | null
          software_version?: string
          store_id?: string
          updated_at?: string
          worldline_terminal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pos_registers_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "pos_registers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_registers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_registers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_sessions: {
        Row: {
          closed_at: string | null
          closed_by_staff_id: string | null
          created_at: string
          id: string
          opened_at: string
          opened_by_staff_id: string | null
          opening_float: number
          register_id: string
          status: string
          store_id: string
          training: boolean
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by_staff_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by_staff_id?: string | null
          opening_float?: number
          register_id: string
          status?: string
          store_id: string
          training?: boolean
        }
        Update: {
          closed_at?: string | null
          closed_by_staff_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by_staff_id?: string | null
          opening_float?: number
          register_id?: string
          status?: string
          store_id?: string
          training?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pos_sessions_register_id_fkey"
            columns: ["register_id"]
            isOneToOne: false
            referencedRelation: "pos_registers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_shifts: {
        Row: {
          cashier_id: string
          closed_at: string | null
          closing_cash_ore: number | null
          id: string
          notes: string | null
          opened_at: string
          opening_float_ore: number
        }
        ComputedFields: never
        Insert: {
          cashier_id: string
          closed_at?: string | null
          closing_cash_ore?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float_ore?: number
        }
        Update: {
          cashier_id?: string
          closed_at?: string | null
          closing_cash_ore?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_float_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_shifts_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "pos_cashiers"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_store_price_overrides: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          lot_number: string | null
          percent_off: number | null
          price_inc_vat: number
          product_id: string
          reason: string
          store_id: string
          valid_from: string
          valid_to: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lot_number?: string | null
          percent_off?: number | null
          price_inc_vat: number
          product_id: string
          reason: string
          store_id: string
          valid_from?: string
          valid_to: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lot_number?: string | null
          percent_off?: number | null
          price_inc_vat?: number
          product_id?: string
          reason?: string
          store_id?: string
          valid_from?: string
          valid_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_store_price_overrides_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_store_price_overrides_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_store_price_overrides_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_store_price_overrides_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_store_price_overrides_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_sync_queue: {
        Row: {
          attempts: number
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          last_error: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          last_error?: string | null
          payload: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Relationships: []
      }
      pos_transaction_items: {
        Row: {
          barcode: string | null
          catalog_reference: string | null
          discount_ore: number
          external_line_no: number | null
          external_quantity: number | null
          external_sku: string | null
          id: string
          line_total_ore: number
          list_price_ore: number | null
          lot_id: string | null
          matched_by: string | null
          movement_id: string | null
          pos_unit: string | null
          price_deviation_ore: number | null
          product_id: string | null
          product_name: string
          quantity: number
          quantity_source: string | null
          review_status: string
          sku: string | null
          sumup_features: Json | null
          sumup_item_type: string | null
          transaction_id: string
          unit: string
          unit_mismatch: boolean
          unit_price_ore: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          catalog_reference?: string | null
          discount_ore?: number
          external_line_no?: number | null
          external_quantity?: number | null
          external_sku?: string | null
          id?: string
          line_total_ore: number
          list_price_ore?: number | null
          lot_id?: string | null
          matched_by?: string | null
          movement_id?: string | null
          pos_unit?: string | null
          price_deviation_ore?: number | null
          product_id?: string | null
          product_name: string
          quantity: number
          quantity_source?: string | null
          review_status?: string
          sku?: string | null
          sumup_features?: Json | null
          sumup_item_type?: string | null
          transaction_id: string
          unit: string
          unit_mismatch?: boolean
          unit_price_ore: number
          vat_rate: number
        }
        Update: {
          barcode?: string | null
          catalog_reference?: string | null
          discount_ore?: number
          external_line_no?: number | null
          external_quantity?: number | null
          external_sku?: string | null
          id?: string
          line_total_ore?: number
          list_price_ore?: number | null
          lot_id?: string | null
          matched_by?: string | null
          movement_id?: string | null
          pos_unit?: string | null
          price_deviation_ore?: number | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          quantity_source?: string | null
          review_status?: string
          sku?: string | null
          sumup_features?: Json | null
          sumup_item_type?: string | null
          transaction_id?: string
          unit?: string
          unit_mismatch?: boolean
          unit_price_ore?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_transaction_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "pos_transaction_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transaction_items_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transaction_items_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["fix_movement_id"]
          },
          {
            foreignKeyName: "pos_transaction_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transaction_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pos_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_transactions: {
        Row: {
          cashier_id: string | null
          control_code: string | null
          currency: string
          external_cashier: string | null
          external_id: string | null
          external_receipt_no: string | null
          external_register: string | null
          id: string
          legal_entity_id: string | null
          occurred_at: string
          parked: boolean
          parked_label: string | null
          payment_details: Json | null
          payment_method: string
          receipt_no: number
          refund_source: string | null
          reversed_transaction_id: string | null
          shift_id: string | null
          source: string
          status: string
          store_id: string | null
          sumup_chargeback: boolean
          test_mode: boolean
          total_ore: number
          vat_breakdown: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cashier_id?: string | null
          control_code?: string | null
          currency?: string
          external_cashier?: string | null
          external_id?: string | null
          external_receipt_no?: string | null
          external_register?: string | null
          id?: string
          legal_entity_id?: string | null
          occurred_at?: string
          parked?: boolean
          parked_label?: string | null
          payment_details?: Json | null
          payment_method: string
          receipt_no?: number
          refund_source?: string | null
          reversed_transaction_id?: string | null
          shift_id?: string | null
          source?: string
          status?: string
          store_id?: string | null
          sumup_chargeback?: boolean
          test_mode?: boolean
          total_ore?: number
          vat_breakdown?: NonNullable<Json>
        }
        Update: {
          cashier_id?: string | null
          control_code?: string | null
          currency?: string
          external_cashier?: string | null
          external_id?: string | null
          external_receipt_no?: string | null
          external_register?: string | null
          id?: string
          legal_entity_id?: string | null
          occurred_at?: string
          parked?: boolean
          parked_label?: string | null
          payment_details?: Json | null
          payment_method?: string
          receipt_no?: number
          refund_source?: string | null
          reversed_transaction_id?: string | null
          shift_id?: string | null
          source?: string
          status?: string
          store_id?: string | null
          sumup_chargeback?: boolean
          test_mode?: boolean
          total_ore?: number
          vat_breakdown?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pos_transactions_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "pos_transactions_reversed_transaction_id_fkey"
            columns: ["reversed_transaction_id"]
            isOneToOne: false
            referencedRelation: "pos_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transactions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transactions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pos_transactions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transactions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      pos_vat_rates: {
        Row: {
          category: string
          country_code: string
          created_at: string
          id: string
          note: string | null
          rate: number
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          country_code: string
          created_at?: string
          id?: string
          note?: string | null
          rate: number
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          category?: string
          country_code?: string
          created_at?: string
          id?: string
          note?: string | null
          rate?: number
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      price_history: {
        Row: {
          changed_by: string | null
          cost_price: number | null
          created_at: string | null
          id: string
          new_price: number | null
          old_price: number | null
          product_id: string
          publish_status: string | null
          published_at: string | null
          reason: string | null
          retail_suggested: number | null
          sku: string | null
          source_ai_utkast_id: number | null
          valid_from: string | null
          wholesale_price: number | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          cost_price?: number | null
          created_at?: string | null
          id?: string
          new_price?: number | null
          old_price?: number | null
          product_id: string
          publish_status?: string | null
          published_at?: string | null
          reason?: string | null
          retail_suggested?: number | null
          sku?: string | null
          source_ai_utkast_id?: number | null
          valid_from?: string | null
          wholesale_price?: number | null
        }
        Update: {
          changed_by?: string | null
          cost_price?: number | null
          created_at?: string | null
          id?: string
          new_price?: number | null
          old_price?: number | null
          product_id?: string
          publish_status?: string | null
          published_at?: string | null
          reason?: string | null
          retail_suggested?: number | null
          sku?: string | null
          source_ai_utkast_id?: number | null
          valid_from?: string | null
          wholesale_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      price_list_items: {
        Row: {
          barcode: string | null
          category: string | null
          id: string
          pos_enabled: boolean
          price: number
          price_list_id: string
          product_id: string | null
          product_name: string
          sku: string | null
          sort_order: number
          unit: string | null
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          category?: string | null
          id?: string
          pos_enabled?: boolean
          price?: number
          price_list_id: string
          product_id?: string | null
          product_name: string
          sku?: string | null
          sort_order?: number
          unit?: string | null
          vat_rate?: number
        }
        Update: {
          barcode?: string | null
          category?: string | null
          id?: string
          pos_enabled?: boolean
          price?: number
          price_list_id?: string
          product_id?: string | null
          product_name?: string
          sku?: string | null
          sort_order?: number
          unit?: string | null
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "pos_price_overview"
            referencedColumns: ["price_list_id"]
          },
          {
            foreignKeyName: "price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      price_lists: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          id: string
          legal_entity_id: string | null
          name: string
          notes: string | null
          pos_enabled: boolean
          store_id: string | null
          total_products: number
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          legal_entity_id?: string | null
          name: string
          notes?: string | null
          pos_enabled?: boolean
          store_id?: string | null
          total_products?: number
          updated_at?: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          legal_entity_id?: string | null
          name?: string
          notes?: string | null
          pos_enabled?: boolean
          store_id?: string | null
          total_products?: number
          updated_at?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_lists_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      price_overrides: {
        Row: {
          article_id: string
          channel: string
          created_at: string
          customer_tier_id: string | null
          effective_date: string
          id: string
          price_ore: number
          set_by: string | null
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          channel?: string
          created_at?: string
          customer_tier_id?: string | null
          effective_date?: string
          id?: string
          price_ore: number
          set_by?: string | null
          store_id?: string | null
        }
        Update: {
          article_id?: string
          channel?: string
          created_at?: string
          customer_tier_id?: string | null
          effective_date?: string
          id?: string
          price_ore?: number
          set_by?: string | null
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_overrides_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "makrilltrade_articles_cache"
            referencedColumns: ["article_id"]
          },
        ]
      }
      price_publish_log: {
        Row: {
          ai_utkast_id: number | null
          created_at: string
          error: string | null
          id: string
          price_history_id: string | null
          request: Json | null
          response: Json | null
          sku: string | null
          status: string
          target: string
        }
        ComputedFields: never
        Insert: {
          ai_utkast_id?: number | null
          created_at?: string
          error?: string | null
          id?: string
          price_history_id?: string | null
          request?: Json | null
          response?: Json | null
          sku?: string | null
          status: string
          target: string
        }
        Update: {
          ai_utkast_id?: number | null
          created_at?: string
          error?: string | null
          id?: string
          price_history_id?: string | null
          request?: Json | null
          response?: Json | null
          sku?: string | null
          status?: string
          target?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_publish_log_price_history_id_fkey"
            columns: ["price_history_id"]
            isOneToOne: false
            referencedRelation: "price_history"
            referencedColumns: ["id"]
          },
        ]
      }
      price_tiers: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          id: string
          name: string
          region: string | null
          sort_order: number
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          id?: string
          name: string
          region?: string | null
          sort_order?: number
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          id?: string
          name?: string
          region?: string | null
          sort_order?: number
          updated_at?: string
          vat_rate?: number
        }
        Relationships: []
      }
      pricing_rules: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          labour_per_unit: number
          method: string
          note: string | null
          product_id: string | null
          rounding: string
          scope_type: string
          stage: string
          store_id: string | null
          updated_at: string
          valid_from: string
          value: number
          vat_rate: number | null
          yield_pct: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          labour_per_unit?: number
          method?: string
          note?: string | null
          product_id?: string | null
          rounding?: string
          scope_type?: string
          stage: string
          store_id?: string | null
          updated_at?: string
          valid_from?: string
          value?: number
          vat_rate?: number | null
          yield_pct?: number | null
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          labour_per_unit?: number
          method?: string
          note?: string | null
          product_id?: string | null
          rounding?: string
          scope_type?: string
          stage?: string
          store_id?: string | null
          updated_at?: string
          valid_from?: string
          value?: number
          vat_rate?: number | null
          yield_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pricing_rules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_rules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      processing_surcharges: {
        Row: {
          applies: boolean
          category: string
          created_at: string
          id: string
          surcharge_per_kg: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies?: boolean
          category: string
          created_at?: string
          id?: string
          surcharge_per_kg?: number
          updated_at?: string
        }
        Update: {
          applies?: boolean
          category?: string
          created_at?: string
          id?: string
          surcharge_per_kg?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_completion_queue: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          field: string
          final_value: Json | null
          id: string
          product_id: string
          status: string
          suggestion: Json | null
          suggestion_note: string | null
          suggestion_source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          field: string
          final_value?: Json | null
          id?: string
          product_id: string
          status?: string
          suggestion?: Json | null
          suggestion_note?: string | null
          suggestion_source?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          field?: string
          final_value?: Json | null
          id?: string
          product_id?: string
          status?: string
          suggestion?: Json | null
          suggestion_note?: string | null
          suggestion_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_completion_queue_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_completion_queue_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_completion_runs: {
        Row: {
          id: string
          kind: string
          label: string | null
          started_at: string
          started_by: string | null
          summary: Json | null
          undone_at: string | null
          undone_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind?: string
          label?: string | null
          started_at?: string
          started_by?: string | null
          summary?: Json | null
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          id?: string
          kind?: string
          label?: string | null
          started_at?: string
          started_by?: string | null
          summary?: Json | null
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: []
      }
      product_declaration_changes: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_by_name: string | null
          field: string
          id: string
          new_value: Json | null
          old_value: Json | null
          product_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          field: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          product_id: string
          source: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          field?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          product_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_declaration_changes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_declaration_changes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_families: {
        Row: {
          base_unit: string
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_unit?: string
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          base_unit?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      product_field_changes: {
        Row: {
          actor: string | null
          created_at: string
          field: string
          id: string
          is_auto: boolean
          new_value: Json | null
          old_value: Json | null
          product_id: string
          run_id: string | null
          source: string
          undo_status: string | null
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          field: string
          id?: string
          is_auto?: boolean
          new_value?: Json | null
          old_value?: Json | null
          product_id: string
          run_id?: string | null
          source: string
          undo_status?: string | null
          undone_at?: string | null
        }
        Update: {
          actor?: string | null
          created_at?: string
          field?: string
          id?: string
          is_auto?: boolean
          new_value?: Json | null
          old_value?: Json | null
          product_id?: string
          run_id?: string | null
          source?: string
          undo_status?: string | null
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_field_changes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_field_changes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_field_changes_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "product_completion_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      product_notes: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string | null
          id: string
          note: string
          product_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          id?: string
          note: string
          product_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          id?: string
          note?: string
          product_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_notes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_notes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "product_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      product_stock_locations: {
        Row: {
          arrival_date: string | null
          avg_cost: number
          expiry_date: string | null
          id: string
          in_count_list: boolean
          location_id: string
          min_stock: number | null
          product_id: string
          quantity: number
          shop_order_id: string | null
          stock_value: number
          unit_cost: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_date?: string | null
          avg_cost?: number
          expiry_date?: string | null
          id?: string
          in_count_list?: boolean
          location_id: string
          min_stock?: number | null
          product_id: string
          quantity?: number
          shop_order_id?: string | null
          stock_value?: number
          unit_cost?: number | null
          updated_at?: string | null
        }
        Update: {
          arrival_date?: string | null
          avg_cost?: number
          expiry_date?: string | null
          id?: string
          in_count_list?: boolean
          location_id?: string
          min_stock?: number | null
          product_id?: string
          quantity?: number
          shop_order_id?: string | null
          stock_value?: number
          unit_cost?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "product_stock_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_locations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_locations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_locations_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      production_batches: {
        Row: {
          batch_number: string
          created_at: string | null
          description: string | null
          end_time: string | null
          id: string
          notes: string | null
          operator: string | null
          planned_date: string
          product_id: string
          quantity: number
          start_time: string | null
          status: string
          unit: string | null
          waste_kg: number | null
        }
        ComputedFields: never
        Insert: {
          batch_number: string
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          operator?: string | null
          planned_date?: string
          product_id: string
          quantity: number
          start_time?: string | null
          status?: string
          unit?: string | null
          waste_kg?: number | null
        }
        Update: {
          batch_number?: string
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          operator?: string | null
          planned_date?: string
          product_id?: string
          quantity?: number
          start_time?: string | null
          status?: string
          unit?: string | null
          waste_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "production_batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_order_lines: {
        Row: {
          actual_qty: number | null
          cost_price: number
          created_at: string
          detail_form: string
          detail_name: string
          id: string
          is_processed: boolean
          margin_weight: number
          order_id: string
          planned_pct: number
          planned_qty: number
          product_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_qty?: number | null
          cost_price?: number
          created_at?: string
          detail_form: string
          detail_name: string
          id?: string
          is_processed?: boolean
          margin_weight?: number
          order_id: string
          planned_pct?: number
          planned_qty?: number
          product_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          actual_qty?: number | null
          cost_price?: number
          created_at?: string
          detail_form?: string
          detail_name?: string
          id?: string
          is_processed?: boolean
          margin_weight?: number
          order_id?: string
          planned_pct?: number
          planned_qty?: number
          product_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_order_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_orders: {
        Row: {
          actual_waste_pct: number | null
          batch_number: string | null
          created_at: string
          created_by: string | null
          expected_return_date: string | null
          external_price_per_kg: number | null
          external_supplier_id: string | null
          external_supplier_name: string | null
          id: string
          notes: string | null
          order_number: string | null
          order_type: string
          production_date: string
          purchase_price_per_kg: number
          purchase_report_line_id: string | null
          raw_form: string
          raw_name: string
          raw_product_id: string | null
          raw_quantity: number
          raw_sku: string | null
          raw_unit: string
          species_group: string | null
          status: string
          store_id: string | null
          supplier_name: string | null
          updated_at: string
          waste_pct: number
        }
        ComputedFields: never
        Insert: {
          actual_waste_pct?: number | null
          batch_number?: string | null
          created_at?: string
          created_by?: string | null
          expected_return_date?: string | null
          external_price_per_kg?: number | null
          external_supplier_id?: string | null
          external_supplier_name?: string | null
          id?: string
          notes?: string | null
          order_number?: string | null
          order_type?: string
          production_date?: string
          purchase_price_per_kg?: number
          purchase_report_line_id?: string | null
          raw_form?: string
          raw_name: string
          raw_product_id?: string | null
          raw_quantity: number
          raw_sku?: string | null
          raw_unit?: string
          species_group?: string | null
          status?: string
          store_id?: string | null
          supplier_name?: string | null
          updated_at?: string
          waste_pct?: number
        }
        Update: {
          actual_waste_pct?: number | null
          batch_number?: string | null
          created_at?: string
          created_by?: string | null
          expected_return_date?: string | null
          external_price_per_kg?: number | null
          external_supplier_id?: string | null
          external_supplier_name?: string | null
          id?: string
          notes?: string | null
          order_number?: string | null
          order_type?: string
          production_date?: string
          purchase_price_per_kg?: number
          purchase_report_line_id?: string | null
          raw_form?: string
          raw_name?: string
          raw_product_id?: string | null
          raw_quantity?: number
          raw_sku?: string | null
          raw_unit?: string
          species_group?: string | null
          status?: string
          store_id?: string | null
          supplier_name?: string | null
          updated_at?: string
          waste_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_orders_external_supplier_id_fkey"
            columns: ["external_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "production_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      production_recipes: {
        Row: {
          active: boolean
          allergens: string | null
          batch_yield: string | null
          category: string
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          ingredients: NonNullable<Json>
          name: string
          prep_minutes: number | null
          product_id: string | null
          shelf_life_days: number | null
          steps: NonNullable<Json>
          temperature: string | null
          tips: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allergens?: string | null
          batch_yield?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          ingredients?: NonNullable<Json>
          name: string
          prep_minutes?: number | null
          product_id?: string | null
          shelf_life_days?: number | null
          steps?: NonNullable<Json>
          temperature?: string | null
          tips?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          allergens?: string | null
          batch_yield?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          ingredients?: NonNullable<Json>
          name?: string
          prep_minutes?: number | null
          product_id?: string | null
          shelf_life_days?: number | null
          steps?: NonNullable<Json>
          temperature?: string | null
          tips?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_recipes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_recipes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_report_lines: {
        Row: {
          created_at: string | null
          id: string
          notes: string | null
          operator: string | null
          product_id: string | null
          product_name: string
          production_date: string | null
          quantity: number
          report_id: string
          status: string
          target_quantity: number | null
          unit: string | null
          yield_percent: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          notes?: string | null
          operator?: string | null
          product_id?: string | null
          product_name: string
          production_date?: string | null
          quantity?: number
          report_id: string
          status?: string
          target_quantity?: number | null
          unit?: string | null
          yield_percent?: never
        }
        Update: {
          created_at?: string | null
          id?: string
          notes?: string | null
          operator?: string | null
          product_id?: string | null
          product_name?: string
          production_date?: string | null
          quantity?: number
          report_id?: string
          status?: string
          target_quantity?: number | null
          unit?: string | null
          yield_percent?: never
        }
        Relationships: [
          {
            foreignKeyName: "production_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_report_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "production_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      production_reports: {
        Row: {
          archived_at: string | null
          created_at: string | null
          display_name: string | null
          id: string
          notes: string | null
          report_name: string
          status: string
          total_quantity: number | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string
          notes?: string | null
          report_name: string
          status?: string
          total_quantity?: number | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string
          notes?: string | null
          report_name?: string
          status?: string
          total_quantity?: number | null
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean | null
          allergens: string[]
          allergens_checked: boolean
          barcode: string | null
          bookable_online: boolean
          booking_circa_price: number | null
          booking_display_name: string | null
          booking_lead_days: number
          booking_step: number | null
          booking_volume_alarm: number | null
          catch_weight: boolean
          category: string
          cost_price: number
          cost_price_inherited: boolean
          cost_price_source: string | null
          created_at: string | null
          day_price: number
          day_price_lots: number
          day_price_updated_at: string | null
          declaration_not_required: boolean
          dold_i_partnerfeed: boolean
          exempt_species_data: boolean
          export_documentation_required: boolean | null
          family_id: string | null
          fao_code: string | null
          hs_code: string | null
          id: string
          image_url: string | null
          ingredients_checked_at: string | null
          ingredients_checked_by: string | null
          ingredients_source: string | null
          ingredients_text: string | null
          is_bivalve: boolean
          is_production_item: boolean
          latin_name: string | null
          may_contain: string[]
          name: string
          nominal_weight_kg: number | null
          origin: string | null
          parasite_treatment_required: boolean
          parent_product_id: string | null
          producer: string | null
          purchasable: boolean
          purchase_lead_days: number
          requires_processing: boolean
          retail_suggested: number | null
          shelf_life_days: number | null
          shelf_life_open_days: number | null
          size_grade_id: string | null
          sku: string
          species_group: string | null
          stock: number
          sub_ingredients_missing: boolean
          supplier_id: string | null
          traceability_exempt: boolean
          unit: string
          updated_at: string | null
          weight_per_piece: number | null
          wholesale_price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          allergens?: string[]
          allergens_checked?: boolean
          barcode?: string | null
          bookable_online?: boolean
          booking_circa_price?: number | null
          booking_display_name?: string | null
          booking_lead_days?: number
          booking_step?: number | null
          booking_volume_alarm?: number | null
          catch_weight?: boolean
          category: string
          cost_price?: number
          cost_price_inherited?: boolean
          cost_price_source?: string | null
          created_at?: string | null
          day_price?: number
          day_price_lots?: number
          day_price_updated_at?: string | null
          declaration_not_required?: boolean
          dold_i_partnerfeed?: boolean
          exempt_species_data?: boolean
          export_documentation_required?: never
          family_id?: string | null
          fao_code?: string | null
          hs_code?: string | null
          id?: string
          image_url?: string | null
          ingredients_checked_at?: string | null
          ingredients_checked_by?: string | null
          ingredients_source?: string | null
          ingredients_text?: string | null
          is_bivalve?: boolean
          is_production_item?: boolean
          latin_name?: string | null
          may_contain?: string[]
          name: string
          nominal_weight_kg?: number | null
          origin?: string | null
          parasite_treatment_required?: boolean
          parent_product_id?: string | null
          producer?: string | null
          purchasable?: boolean
          purchase_lead_days?: number
          requires_processing?: boolean
          retail_suggested?: number | null
          shelf_life_days?: number | null
          shelf_life_open_days?: number | null
          size_grade_id?: string | null
          sku: string
          species_group?: string | null
          stock?: number
          sub_ingredients_missing?: boolean
          supplier_id?: string | null
          traceability_exempt?: boolean
          unit?: string
          updated_at?: string | null
          weight_per_piece?: number | null
          wholesale_price?: number
        }
        Update: {
          active?: boolean | null
          allergens?: string[]
          allergens_checked?: boolean
          barcode?: string | null
          bookable_online?: boolean
          booking_circa_price?: number | null
          booking_display_name?: string | null
          booking_lead_days?: number
          booking_step?: number | null
          booking_volume_alarm?: number | null
          catch_weight?: boolean
          category?: string
          cost_price?: number
          cost_price_inherited?: boolean
          cost_price_source?: string | null
          created_at?: string | null
          day_price?: number
          day_price_lots?: number
          day_price_updated_at?: string | null
          declaration_not_required?: boolean
          dold_i_partnerfeed?: boolean
          exempt_species_data?: boolean
          export_documentation_required?: never
          family_id?: string | null
          fao_code?: string | null
          hs_code?: string | null
          id?: string
          image_url?: string | null
          ingredients_checked_at?: string | null
          ingredients_checked_by?: string | null
          ingredients_source?: string | null
          ingredients_text?: string | null
          is_bivalve?: boolean
          is_production_item?: boolean
          latin_name?: string | null
          may_contain?: string[]
          name?: string
          nominal_weight_kg?: number | null
          origin?: string | null
          parasite_treatment_required?: boolean
          parent_product_id?: string | null
          producer?: string | null
          purchasable?: boolean
          purchase_lead_days?: number
          requires_processing?: boolean
          retail_suggested?: number | null
          shelf_life_days?: number | null
          shelf_life_open_days?: number | null
          size_grade_id?: string | null
          sku?: string
          species_group?: string | null
          stock?: number
          sub_ingredients_missing?: boolean
          supplier_id?: string | null
          traceability_exempt?: boolean
          unit?: string
          updated_at?: string | null
          weight_per_piece?: number | null
          wholesale_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "product_families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_parent_product_id_fkey"
            columns: ["parent_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_parent_product_id_fkey"
            columns: ["parent_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_size_grade_id_fkey"
            columns: ["size_grade_id"]
            isOneToOne: false
            referencedRelation: "size_grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_reconciliation_settings: {
        Row: {
          average_weeks: number
          created_at: string
          id: string
          surplus_warn_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          average_weeks?: number
          created_at?: string
          id?: string
          surplus_warn_pct?: number
          updated_at?: string
        }
        Update: {
          average_weeks?: number
          created_at?: string
          id?: string
          surplus_warn_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      purchase_report_lines: {
        Row: {
          amount_mismatch: boolean
          batch_quantities: Json | null
          best_before: string | null
          catch_area: string | null
          catch_date_from: string | null
          catch_date_to: string | null
          certificate: string | null
          condition: string | null
          created_at: string | null
          expected_arrival_date: string | null
          fishing_gear: string | null
          fishing_gear_code: string | null
          fx_rate: number | null
          grade: string | null
          id: string
          kolli: number | null
          kolli_saknas: boolean
          latin_name: string | null
          line_total: number | null
          line_total_source: number | null
          lot_id: string | null
          lot_numbers: string[]
          match_method: string | null
          movement_id: string | null
          ordered_quantity: number | null
          parent_line_id: string | null
          parti_saknas: boolean
          presentation: string | null
          product_id: string | null
          product_name: string
          purchase_date: string | null
          qty_variance_flag: boolean
          quantity: number
          report_id: string
          size_grade: number | null
          source_currency: string | null
          species_fao_code: string | null
          status: string
          store_id: string | null
          supplier_article_no: string | null
          supplier_name: string | null
          unit: string | null
          unit_price: number | null
          unit_price_source: number | null
          vessel_name: string | null
          vessel_nation: string | null
          vessel_reg: string | null
          zero_price_confirmed: boolean
        }
        ComputedFields: never
        Insert: {
          amount_mismatch?: boolean
          batch_quantities?: Json | null
          best_before?: string | null
          catch_area?: string | null
          catch_date_from?: string | null
          catch_date_to?: string | null
          certificate?: string | null
          condition?: string | null
          created_at?: string | null
          expected_arrival_date?: string | null
          fishing_gear?: string | null
          fishing_gear_code?: string | null
          fx_rate?: number | null
          grade?: string | null
          id?: string
          kolli?: number | null
          kolli_saknas?: boolean
          latin_name?: string | null
          line_total?: number | null
          line_total_source?: number | null
          lot_id?: string | null
          lot_numbers?: string[]
          match_method?: string | null
          movement_id?: string | null
          ordered_quantity?: number | null
          parent_line_id?: string | null
          parti_saknas?: boolean
          presentation?: string | null
          product_id?: string | null
          product_name: string
          purchase_date?: string | null
          qty_variance_flag?: boolean
          quantity?: number
          report_id: string
          size_grade?: number | null
          source_currency?: string | null
          species_fao_code?: string | null
          status?: string
          store_id?: string | null
          supplier_article_no?: string | null
          supplier_name?: string | null
          unit?: string | null
          unit_price?: number | null
          unit_price_source?: number | null
          vessel_name?: string | null
          vessel_nation?: string | null
          vessel_reg?: string | null
          zero_price_confirmed?: boolean
        }
        Update: {
          amount_mismatch?: boolean
          batch_quantities?: Json | null
          best_before?: string | null
          catch_area?: string | null
          catch_date_from?: string | null
          catch_date_to?: string | null
          certificate?: string | null
          condition?: string | null
          created_at?: string | null
          expected_arrival_date?: string | null
          fishing_gear?: string | null
          fishing_gear_code?: string | null
          fx_rate?: number | null
          grade?: string | null
          id?: string
          kolli?: number | null
          kolli_saknas?: boolean
          latin_name?: string | null
          line_total?: number | null
          line_total_source?: number | null
          lot_id?: string | null
          lot_numbers?: string[]
          match_method?: string | null
          movement_id?: string | null
          ordered_quantity?: number | null
          parent_line_id?: string | null
          parti_saknas?: boolean
          presentation?: string | null
          product_id?: string | null
          product_name?: string
          purchase_date?: string | null
          qty_variance_flag?: boolean
          quantity?: number
          report_id?: string
          size_grade?: number | null
          source_currency?: string | null
          species_fao_code?: string | null
          status?: string
          store_id?: string | null
          supplier_article_no?: string | null
          supplier_name?: string | null
          unit?: string | null
          unit_price?: number | null
          unit_price_source?: number | null
          vessel_name?: string | null
          vessel_nation?: string | null
          vessel_reg?: string | null
          zero_price_confirmed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "purchase_report_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "purchase_report_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["fix_movement_id"]
          },
          {
            foreignKeyName: "purchase_report_lines_parent_line_id_fkey"
            columns: ["parent_line_id"]
            isOneToOne: false
            referencedRelation: "purchase_report_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "purchase_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "purchase_report_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_report_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      purchase_report_rejected_lines: {
        Row: {
          created_at: string
          id: string
          raw_data: Json | null
          reason: string
          report_id: string
          row_index: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          raw_data?: Json | null
          reason: string
          report_id: string
          row_index?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          raw_data?: Json | null
          reason?: string
          report_id?: string
          row_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_report_rejected_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "purchase_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_reports: {
        Row: {
          archived_at: string | null
          arrived_at: string | null
          arrived_by: string | null
          created_at: string | null
          delivery_date: string | null
          display_name: string | null
          document_date: string | null
          document_number: string | null
          document_type: string | null
          file_hash: string | null
          file_name: string
          file_url: string
          fx_rate: number | null
          fx_rate_date: string | null
          fx_source: string | null
          id: string
          legal_entity_id: string | null
          notes: string | null
          posted_at: string | null
          posted_by: string | null
          report_date: string
          source_currency: string | null
          status: string
          store_id: string | null
          supplier_id: string | null
          supplier_name_raw: string | null
          total_amount: number | null
          total_amount_source: number | null
          total_ex_vat: number | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          arrived_at?: string | null
          arrived_by?: string | null
          created_at?: string | null
          delivery_date?: string | null
          display_name?: string | null
          document_date?: string | null
          document_number?: string | null
          document_type?: string | null
          file_hash?: string | null
          file_name: string
          file_url: string
          fx_rate?: number | null
          fx_rate_date?: string | null
          fx_source?: string | null
          id?: string
          legal_entity_id?: string | null
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          report_date?: string
          source_currency?: string | null
          status?: string
          store_id?: string | null
          supplier_id?: string | null
          supplier_name_raw?: string | null
          total_amount?: number | null
          total_amount_source?: number | null
          total_ex_vat?: number | null
        }
        Update: {
          archived_at?: string | null
          arrived_at?: string | null
          arrived_by?: string | null
          created_at?: string | null
          delivery_date?: string | null
          display_name?: string | null
          document_date?: string | null
          document_number?: string | null
          document_type?: string | null
          file_hash?: string | null
          file_name?: string
          file_url?: string
          fx_rate?: number | null
          fx_rate_date?: string | null
          fx_source?: string | null
          id?: string
          legal_entity_id?: string | null
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          report_date?: string
          source_currency?: string | null
          status?: string
          store_id?: string | null
          supplier_id?: string | null
          supplier_name_raw?: string | null
          total_amount?: number | null
          total_amount_source?: number | null
          total_ex_vat?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_reports_arrived_by_fkey"
            columns: ["arrived_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_reports_arrived_by_fkey"
            columns: ["arrived_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_reports_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "purchase_reports_posted_by_fkey"
            columns: ["posted_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_reports_posted_by_fkey"
            columns: ["posted_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "purchase_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "purchase_reports_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      report_email_runs: {
        Row: {
          error: string | null
          error_stage: string | null
          facts: Json | null
          finished_at: string | null
          html: string | null
          id: string
          is_test: boolean
          missing_stores: string[] | null
          recipients: string[] | null
          report_date: string
          report_type: string
          resend_message_id: string | null
          started_at: string
          status: string
          stores_expected: number | null
          stores_reported: number | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          error_stage?: string | null
          facts?: Json | null
          finished_at?: string | null
          html?: string | null
          id?: string
          is_test?: boolean
          missing_stores?: string[] | null
          recipients?: string[] | null
          report_date: string
          report_type: string
          resend_message_id?: string | null
          started_at?: string
          status?: string
          stores_expected?: number | null
          stores_reported?: number | null
        }
        Update: {
          error?: string | null
          error_stage?: string | null
          facts?: Json | null
          finished_at?: string | null
          html?: string | null
          id?: string
          is_test?: boolean
          missing_stores?: string[] | null
          recipients?: string[] | null
          report_date?: string
          report_type?: string
          resend_message_id?: string | null
          started_at?: string
          status?: string
          stores_expected?: number | null
          stores_reported?: number | null
        }
        Relationships: []
      }
      report_email_settings: {
        Row: {
          enabled: boolean
          id: boolean
          recipients: string[]
          sender: string
          sender_name: string
          smtp_host: string
          smtp_port: number
          smtp_user: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          recipients?: string[]
          sender?: string
          sender_name?: string
          smtp_host?: string
          smtp_port?: number
          smtp_user?: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: boolean
          recipients?: string[]
          sender?: string
          sender_name?: string
          smtp_host?: string
          smtp_port?: number
          smtp_user?: string
          updated_at?: string
        }
        Relationships: []
      }
      resource_items: {
        Row: {
          active: boolean
          brand: string | null
          category: string | null
          created_at: string
          id: string
          image: string | null
          name: string
          note: string | null
          resource_type: string
          reusable: boolean
          supplier: string | null
          supplier_article_no: string | null
          total_count: number | null
          unit: string | null
          unit_value: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string | null
          category?: string | null
          created_at?: string
          id?: string
          image?: string | null
          name: string
          note?: string | null
          resource_type?: string
          reusable?: boolean
          supplier?: string | null
          supplier_article_no?: string | null
          total_count?: number | null
          unit?: string | null
          unit_value?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand?: string | null
          category?: string | null
          created_at?: string
          id?: string
          image?: string | null
          name?: string
          note?: string | null
          resource_type?: string
          reusable?: boolean
          supplier?: string | null
          supplier_article_no?: string | null
          total_count?: number | null
          unit?: string | null
          unit_value?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      resource_locations: {
        Row: {
          attached_to_resource_id: string | null
          created_at: string
          id: string
          is_normal_location: boolean
          location_text: string | null
          map_zone_id: string | null
          position_code: string | null
          quantity: number | null
          resource_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attached_to_resource_id?: string | null
          created_at?: string
          id?: string
          is_normal_location?: boolean
          location_text?: string | null
          map_zone_id?: string | null
          position_code?: string | null
          quantity?: number | null
          resource_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          attached_to_resource_id?: string | null
          created_at?: string
          id?: string
          is_normal_location?: boolean
          location_text?: string | null
          map_zone_id?: string | null
          position_code?: string | null
          quantity?: number | null
          resource_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_locations_attached_to_resource_id_fkey"
            columns: ["attached_to_resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_locations_map_zone_id_fkey"
            columns: ["map_zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_locations_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_shortage_reports: {
        Row: {
          checklist_item_id: string | null
          created_at: string
          id: string
          item_name: string
          level: string
          note: string | null
          reported_by_staff_id: string | null
          requirement_id: string | null
          resolved_at: string | null
          resolved_by_staff_id: string | null
          resource_id: string | null
          status: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          checklist_item_id?: string | null
          created_at?: string
          id?: string
          item_name: string
          level?: string
          note?: string | null
          reported_by_staff_id?: string | null
          requirement_id?: string | null
          resolved_at?: string | null
          resolved_by_staff_id?: string | null
          resource_id?: string | null
          status?: string
          store_id?: string | null
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string
          id?: string
          item_name?: string
          level?: string
          note?: string | null
          reported_by_staff_id?: string | null
          requirement_id?: string | null
          resolved_at?: string | null
          resolved_by_staff_id?: string | null
          resource_id?: string | null
          status?: string
          store_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resource_shortage_reports_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_reported_by_staff_id_fkey"
            columns: ["reported_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_reported_by_staff_id_fkey"
            columns: ["reported_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "task_resource_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_resolved_by_staff_id_fkey"
            columns: ["resolved_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_resolved_by_staff_id_fkey"
            columns: ["resolved_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_shortage_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      retention_log: {
        Row: {
          deleted_at: string
          deleted_by: string | null
          id: string
          metadata: NonNullable<Json>
          retention_reason: string
          row_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          retention_reason: string
          row_id?: string | null
          table_name: string
        }
        Update: {
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          retention_reason?: string
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      retro_approvers: {
        Row: {
          added_at: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          name: string
          user_id: string
        }
        Update: {
          added_at?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      schedule_events: {
        Row: {
          all_day: boolean
          assigned_to: string | null
          created_at: string
          created_by: string | null
          customer_order_id: string | null
          description: string | null
          end_time: string | null
          event_date: string
          event_type: string
          id: string
          is_done: boolean
          meeting_item_id: string | null
          portal: string
          recurrence_end_date: string | null
          recurrence_type: string
          severity: string
          start_time: string | null
          store_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          customer_order_id?: string | null
          description?: string | null
          end_time?: string | null
          event_date: string
          event_type?: string
          id?: string
          is_done?: boolean
          meeting_item_id?: string | null
          portal?: string
          recurrence_end_date?: string | null
          recurrence_type?: string
          severity?: string
          start_time?: string | null
          store_id?: string | null
          title: string
        }
        Update: {
          all_day?: boolean
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          customer_order_id?: string | null
          description?: string | null
          end_time?: string | null
          event_date?: string
          event_type?: string
          id?: string
          is_done?: boolean
          meeting_item_id?: string | null
          portal?: string
          recurrence_end_date?: string | null
          recurrence_type?: string
          severity?: string
          start_time?: string | null
          store_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_events_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_events_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_events_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_events_meeting_item_id_fkey"
            columns: ["meeting_item_id"]
            isOneToOne: false
            referencedRelation: "meeting_protocol_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "schedule_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      schedule_imports: {
        Row: {
          created_at: string
          created_by: string | null
          filename: string
          id: string
          legal_entity_id: string | null
          row_results: NonNullable<Json>
          source: string
          status: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          filename: string
          id?: string
          legal_entity_id?: string | null
          row_results?: NonNullable<Json>
          source?: string
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          filename?: string
          id?: string
          legal_entity_id?: string | null
          row_results?: NonNullable<Json>
          source?: string
          status?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "schedule_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      schedules: {
        Row: {
          active: boolean
          created_at: string
          end_date: string | null
          id: string
          owner_id: string
          owner_type: string
          rule: NonNullable<Json>
          skip_closed_days: boolean
          start_date: string | null
          store_id: string | null
          times: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          end_date?: string | null
          id?: string
          owner_id: string
          owner_type: string
          rule?: NonNullable<Json>
          skip_closed_days?: boolean
          start_date?: string | null
          store_id?: string | null
          times?: Json | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          end_date?: string | null
          id?: string
          owner_id?: string
          owner_type?: string
          rule?: NonNullable<Json>
          skip_closed_days?: boolean
          start_date?: string | null
          store_id?: string | null
          times?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "schedules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      scomber_pricing_rules: {
        Row: {
          article_id: string
          created_at: string
          fixed_price_ore: number | null
          id: string
          markup_percent: number | null
          max_price_ore: number | null
          min_price_ore: number | null
          round_to_ore: number
          store_multiplier: NonNullable<Json>
          strategy: string
          target_margin_percent: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          fixed_price_ore?: number | null
          id?: string
          markup_percent?: number | null
          max_price_ore?: number | null
          min_price_ore?: number | null
          round_to_ore?: number
          store_multiplier?: NonNullable<Json>
          strategy?: string
          target_margin_percent?: number | null
          updated_at?: string
        }
        Update: {
          article_id?: string
          created_at?: string
          fixed_price_ore?: number | null
          id?: string
          markup_percent?: number | null
          max_price_ore?: number | null
          min_price_ore?: number | null
          round_to_ore?: number
          store_multiplier?: NonNullable<Json>
          strategy?: string
          target_margin_percent?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scomber_pricing_rules_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "makrilltrade_articles_cache"
            referencedColumns: ["article_id"]
          },
        ]
      }
      shift_history: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          changes: NonNullable<Json>
          id: string
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          changes?: NonNullable<Json>
          id?: string
          shift_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          changes?: NonNullable<Json>
          id?: string
          shift_id?: string
        }
        Relationships: []
      }
      shift_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          from_employee_id: string | null
          id: string
          note: string | null
          shift_id: string
          status: string
          to_employee_id: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_employee_id?: string | null
          id?: string
          note?: string | null
          shift_id: string
          status?: string
          to_employee_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_employee_id?: string | null
          id?: string
          note?: string | null
          shift_id?: string
          status?: string
          to_employee_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_requests_from_employee_id_fkey"
            columns: ["from_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_requests_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_requests_to_employee_id_fkey"
            columns: ["to_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_templates: {
        Row: {
          break_minutes: number
          count: number
          created_at: string
          end_time: string
          id: string
          legal_entity_id: string | null
          name: string
          shift_type_id: string | null
          start_time: string
          store_id: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          count?: number
          created_at?: string
          end_time: string
          id?: string
          legal_entity_id?: string | null
          name: string
          shift_type_id?: string | null
          start_time: string
          store_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          break_minutes?: number
          count?: number
          created_at?: string
          end_time?: string
          id?: string
          legal_entity_id?: string | null
          name?: string
          shift_type_id?: string | null
          start_time?: string
          store_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "shift_templates_shift_type_id_fkey"
            columns: ["shift_type_id"]
            isOneToOne: false
            referencedRelation: "shift_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shift_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shift_types: {
        Row: {
          color_token: string
          created_at: string
          id: string
          is_payroll_relevant: boolean
          is_swappable: boolean
          legal_entity_id: string | null
          name: string
          required_competency: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_token?: string
          created_at?: string
          id?: string
          is_payroll_relevant?: boolean
          is_swappable?: boolean
          legal_entity_id?: string | null
          name: string
          required_competency?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color_token?: string
          created_at?: string
          id?: string
          is_payroll_relevant?: boolean
          is_swappable?: boolean
          legal_entity_id?: string | null
          name?: string
          required_competency?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      shifts: {
        Row: {
          break_minutes: number
          created_at: string
          created_by: string | null
          date: string
          employee_id: string | null
          end_time: string
          id: string
          import_id: string | null
          legal_entity_id: string | null
          note: string | null
          published_at: string | null
          shift_type_id: string | null
          start_time: string
          status: string
          store_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          break_minutes: number
          created_at?: string
          created_by?: string | null
          date: string
          employee_id?: string | null
          end_time: string
          id?: string
          import_id?: string | null
          legal_entity_id?: string | null
          note?: string | null
          published_at?: string | null
          shift_type_id?: string | null
          start_time: string
          status?: string
          store_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          break_minutes?: number
          created_at?: string
          created_by?: string | null
          date?: string
          employee_id?: string | null
          end_time?: string
          id?: string
          import_id?: string | null
          legal_entity_id?: string | null
          note?: string | null
          published_at?: string | null
          shift_type_id?: string | null
          start_time?: string
          status?: string
          store_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "schedule_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_shift_type_id_fkey"
            columns: ["shift_type_id"]
            isOneToOne: false
            referencedRelation: "shift_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shop_order_change_requests: {
        Row: {
          change_type: string
          created_at: string
          id: string
          new_value: string
          old_value: string | null
          order_line_id: string | null
          product_id: string | null
          requested_by: string
          resolved_at: string | null
          resolved_by: string | null
          shop_order_id: string
          status: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          change_type: string
          created_at?: string
          id?: string
          new_value: string
          old_value?: string | null
          order_line_id?: string | null
          product_id?: string | null
          requested_by?: string
          resolved_at?: string | null
          resolved_by?: string | null
          shop_order_id: string
          status?: string
          unit?: string | null
        }
        Update: {
          change_type?: string
          created_at?: string
          id?: string
          new_value?: string
          old_value?: string | null
          order_line_id?: string | null
          product_id?: string | null
          requested_by?: string
          resolved_at?: string | null
          resolved_by?: string | null
          shop_order_id?: string
          status?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_change_requests_order_line_id_fkey"
            columns: ["order_line_id"]
            isOneToOne: false
            referencedRelation: "shop_order_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_change_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_change_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_change_requests_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_order_lines: {
        Row: {
          category_section: string | null
          cost_at_order: number | null
          cost_source_at_order: string | null
          delivery_date: string | null
          deviation: string | null
          id: string
          order_date: string | null
          ordered_elsewhere: string | null
          priority: string
          priority_note: string | null
          priority_qty: number | null
          priority_set_at: string | null
          priority_set_by: string | null
          product_id: string
          production_missing: boolean
          quantity_delivered: number | null
          quantity_ordered: number
          shop_order_id: string
          status: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          category_section?: string | null
          cost_at_order?: number | null
          cost_source_at_order?: string | null
          delivery_date?: string | null
          deviation?: string | null
          id?: string
          order_date?: string | null
          ordered_elsewhere?: string | null
          priority?: string
          priority_note?: string | null
          priority_qty?: number | null
          priority_set_at?: string | null
          priority_set_by?: string | null
          product_id: string
          production_missing?: boolean
          quantity_delivered?: number | null
          quantity_ordered?: number
          shop_order_id: string
          status?: string | null
          unit?: string | null
        }
        Update: {
          category_section?: string | null
          cost_at_order?: number | null
          cost_source_at_order?: string | null
          delivery_date?: string | null
          deviation?: string | null
          id?: string
          order_date?: string | null
          ordered_elsewhere?: string | null
          priority?: string
          priority_note?: string | null
          priority_qty?: number | null
          priority_set_at?: string | null
          priority_set_by?: string | null
          product_id?: string
          production_missing?: boolean
          quantity_delivered?: number | null
          quantity_ordered?: number
          shop_order_id?: string
          status?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_lines_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_orders: {
        Row: {
          created_at: string | null
          created_by: string | null
          created_by_user: string | null
          desired_delivery_date: string | null
          dispatched_at: string | null
          id: string
          invoice_status: string | null
          legal_entity_id: string | null
          notes: string | null
          open_locked_at: string | null
          order_week: string
          packer_name: string | null
          priority: number | null
          production_changed_after_done: boolean
          production_done_at: string | null
          production_done_by: string | null
          production_done_by_name: string | null
          production_done_snapshot: Json | null
          production_missing_count: number
          status: string
          store_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          created_by_user?: string | null
          desired_delivery_date?: string | null
          dispatched_at?: string | null
          id?: string
          invoice_status?: string | null
          legal_entity_id?: string | null
          notes?: string | null
          open_locked_at?: string | null
          order_week: string
          packer_name?: string | null
          priority?: number | null
          production_changed_after_done?: boolean
          production_done_at?: string | null
          production_done_by?: string | null
          production_done_by_name?: string | null
          production_done_snapshot?: Json | null
          production_missing_count?: number
          status?: string
          store_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          created_by_user?: string | null
          desired_delivery_date?: string | null
          dispatched_at?: string | null
          id?: string
          invoice_status?: string | null
          legal_entity_id?: string | null
          notes?: string | null
          open_locked_at?: string | null
          order_week?: string
          packer_name?: string | null
          priority?: number | null
          production_changed_after_done?: boolean
          production_done_at?: string | null
          production_done_by?: string | null
          production_done_by_name?: string | null
          production_done_snapshot?: Json | null
          production_missing_count?: number
          status?: string
          store_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_orders_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "shop_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shop_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shop_report_lines: {
        Row: {
          amount: number
          category: string
          id: string
          line_type: string
          notes: string | null
          report_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category: string
          id?: string
          line_type: string
          notes?: string | null
          report_id: string
        }
        Update: {
          amount?: number
          category?: string
          id?: string
          line_type?: string
          notes?: string | null
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_report_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "shop_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_reports: {
        Row: {
          closing_inventory: number
          created_at: string | null
          id: string
          notes: string | null
          opening_inventory: number
          report_month: string | null
          report_type: string
          store_id: string
          updated_at: string | null
          week_number: number | null
          year: number
        }
        ComputedFields: never
        Insert: {
          closing_inventory?: number
          created_at?: string | null
          id?: string
          notes?: string | null
          opening_inventory?: number
          report_month?: string | null
          report_type?: string
          store_id: string
          updated_at?: string | null
          week_number?: number | null
          year: number
        }
        Update: {
          closing_inventory?: number
          created_at?: string | null
          id?: string
          notes?: string | null
          opening_inventory?: number
          report_month?: string | null
          report_type?: string
          store_id?: string
          updated_at?: string | null
          week_number?: number | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shop_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shop_wishes: {
        Row: {
          archived: boolean
          category: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          published_at: string | null
          published_to_wholesale: boolean
          status: string
          store_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          category?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          published_at?: string | null
          published_to_wholesale?: boolean
          status?: string
          store_id: string
          title: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          category?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          published_at?: string | null
          published_to_wholesale?: boolean
          status?: string
          store_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_wishes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shop_wishes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_wishes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shopify_oauth_states: {
        Row: {
          created_at: string
          shop: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          shop: string
          state: string
        }
        Update: {
          created_at?: string
          shop?: string
          state?: string
        }
        Relationships: []
      }
      shopify_oauth_tokens: {
        Row: {
          access_mode: string
          access_token: string
          expires_at: string | null
          scope: string | null
          shop: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          access_token: string
          expires_at?: string | null
          scope?: string | null
          shop: string
          updated_at?: string
        }
        Update: {
          access_mode?: string
          access_token?: string
          expires_at?: string | null
          scope?: string | null
          shop?: string
          updated_at?: string
        }
        Relationships: []
      }
      shopify_product_map: {
        Row: {
          confirmed_by: string | null
          created_at: string
          free_text_only: boolean
          id: string
          product_id: string
          quantity_factor: number
          shop_id: string | null
          shopify_handle: string | null
          shopify_sku: string
          shopify_title: string | null
          shopify_variant: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed_by?: string | null
          created_at?: string
          free_text_only?: boolean
          id?: string
          product_id: string
          quantity_factor?: number
          shop_id?: string | null
          shopify_handle?: string | null
          shopify_sku: string
          shopify_title?: string | null
          shopify_variant?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          confirmed_by?: string | null
          created_at?: string
          free_text_only?: boolean
          id?: string
          product_id?: string
          quantity_factor?: number
          shop_id?: string | null
          shopify_handle?: string | null
          shopify_sku?: string
          shopify_title?: string | null
          shopify_variant?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_product_map_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shopify_shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_product_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shopify_product_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_product_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shopify_shops: {
        Row: {
          active: boolean
          admin_token_env: string
          api_version: string
          created_at: string
          currency: string
          default_store_id: string | null
          id: string
          label: string
          last_webhook_at: string | null
          legal_entity_id: string | null
          shop_domain: string
          sort_by_pickup_location: boolean
          updated_at: string
          webhook_secret_env: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          admin_token_env: string
          api_version?: string
          created_at?: string
          currency?: string
          default_store_id?: string | null
          id?: string
          label: string
          last_webhook_at?: string | null
          legal_entity_id?: string | null
          shop_domain: string
          sort_by_pickup_location?: boolean
          updated_at?: string
          webhook_secret_env: string
        }
        Update: {
          active?: boolean
          admin_token_env?: string
          api_version?: string
          created_at?: string
          currency?: string
          default_store_id?: string | null
          id?: string
          label?: string
          last_webhook_at?: string | null
          legal_entity_id?: string | null
          shop_domain?: string
          sort_by_pickup_location?: boolean
          updated_at?: string
          webhook_secret_env?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_shops_default_store_id_fkey"
            columns: ["default_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shopify_shops_default_store_id_fkey"
            columns: ["default_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_shops_default_store_id_fkey"
            columns: ["default_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shopify_shops_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      shopify_store_map: {
        Row: {
          active: boolean
          created_at: string
          id: string
          key_type: string
          key_value: string
          label: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          key_type: string
          key_value: string
          label?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          key_type?: string
          key_value?: string
          label?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shopify_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_store_map_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      shopify_webhook_events: {
        Row: {
          attempts: number
          customer_order_id: string | null
          error: string | null
          hmac_valid: boolean
          id: string
          last_attempt_at: string | null
          payload: Json | null
          processed_at: string | null
          raw_body: string | null
          received_at: string
          resolved_by: string | null
          shop_domain: string | null
          shop_id: string | null
          shopify_order_id: string | null
          shopify_order_number: string | null
          status: string
          store_id: string | null
          topic: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          customer_order_id?: string | null
          error?: string | null
          hmac_valid?: boolean
          id?: string
          last_attempt_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          raw_body?: string | null
          received_at?: string
          resolved_by?: string | null
          shop_domain?: string | null
          shop_id?: string | null
          shopify_order_id?: string | null
          shopify_order_number?: string | null
          status?: string
          store_id?: string | null
          topic?: string
        }
        Update: {
          attempts?: number
          customer_order_id?: string | null
          error?: string | null
          hmac_valid?: boolean
          id?: string
          last_attempt_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          raw_body?: string | null
          received_at?: string
          resolved_by?: string | null
          shop_domain?: string | null
          shop_id?: string | null
          shopify_order_id?: string | null
          shopify_order_number?: string | null
          status?: string
          store_id?: string | null
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_webhook_events_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_webhook_events_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shopify_shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_webhook_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "shopify_webhook_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopify_webhook_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      sick_day_attest_log: {
        Row: {
          day: string
          decided_at: string
          decided_by: string
          decided_by_name: string | null
          employee_id: string
          id: string
          note: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          day: string
          decided_at?: string
          decided_by: string
          decided_by_name?: string | null
          employee_id: string
          id?: string
          note?: string | null
          status: string
        }
        Update: {
          day?: string
          decided_at?: string
          decided_by?: string
          decided_by_name?: string | null
          employee_id?: string
          id?: string
          note?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sick_day_attest_log_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      sick_day_attests: {
        Row: {
          day: string
          decided_at: string
          decided_by: string
          decided_by_name: string | null
          employee_id: string
          id: string
          note: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          day: string
          decided_at?: string
          decided_by: string
          decided_by_name?: string | null
          employee_id: string
          id?: string
          note?: string | null
          status: string
        }
        Update: {
          day?: string
          decided_at?: string
          decided_by?: string
          decided_by_name?: string | null
          employee_id?: string
          id?: string
          note?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sick_day_attests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      sick_periods: {
        Row: {
          created_at: string
          employee_id: string
          first_day: string
          fk_reminder_sent_at: string | null
          id: string
          karens_applied: boolean
          last_day: string | null
          medical_cert_received_at: string | null
          medical_cert_received_by: string | null
          note: string | null
          reopened_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          first_day: string
          fk_reminder_sent_at?: string | null
          id?: string
          karens_applied?: boolean
          last_day?: string | null
          medical_cert_received_at?: string | null
          medical_cert_received_by?: string | null
          note?: string | null
          reopened_count?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          first_day?: string
          fk_reminder_sent_at?: string | null
          id?: string
          karens_applied?: boolean
          last_day?: string | null
          medical_cert_received_at?: string | null
          medical_cert_received_by?: string | null
          note?: string | null
          reopened_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sick_periods_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      size_grades: {
        Row: {
          active: boolean
          created_at: string
          grade_no: number
          id: string
          label: string | null
          max_count_per_kg: number | null
          max_weight_kg: number | null
          min_count_per_kg: number | null
          min_weight_kg: number | null
          note: string | null
          species_group: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          grade_no: number
          id?: string
          label?: string | null
          max_count_per_kg?: number | null
          max_weight_kg?: number | null
          min_count_per_kg?: number | null
          min_weight_kg?: number | null
          note?: string | null
          species_group: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          grade_no?: number
          id?: string
          label?: string | null
          max_count_per_kg?: number | null
          max_weight_kg?: number | null
          min_count_per_kg?: number | null
          min_weight_kg?: number | null
          note?: string | null
          species_group?: string
          updated_at?: string
        }
        Relationships: []
      }
      sms_log: {
        Row: {
          cost: number | null
          created_at: string
          customer_order_id: string | null
          error: string | null
          id: string
          phone_normalized: string | null
          provider_id: string | null
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          cost?: number | null
          created_at?: string
          customer_order_id?: string | null
          error?: string | null
          id?: string
          phone_normalized?: string | null
          provider_id?: string | null
          status: string
          type: string
        }
        Update: {
          cost?: number | null
          created_at?: string
          customer_order_id?: string | null
          error?: string | null
          id?: string
          phone_normalized?: string | null
          provider_id?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_log_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      species_cut_models: {
        Row: {
          created_at: string
          cut_model: string
          grade_limit: number | null
          id: string
          min_piece_weight_kg: number | null
          note: string | null
          size_grade: number | null
          species_group: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cut_model: string
          grade_limit?: number | null
          id?: string
          min_piece_weight_kg?: number | null
          note?: string | null
          size_grade?: number | null
          species_group: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cut_model?: string
          grade_limit?: number | null
          id?: string
          min_piece_weight_kg?: number | null
          note?: string | null
          size_grade?: number | null
          species_group?: string
          updated_at?: string
        }
        Relationships: []
      }
      species_latin_aliases: {
        Row: {
          alias: string
          created_at: string
          id: string
          latin_name: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_at?: string
          id?: string
          latin_name: string
          note?: string | null
        }
        Update: {
          alias?: string
          created_at?: string
          id?: string
          latin_name?: string
          note?: string | null
        }
        Relationships: []
      }
      staff: {
        Row: {
          age: number | null
          created_at: string | null
          email: string | null
          employment_type: string
          first_name: string
          hourly_rate: number | null
          id: string
          last_name: string
          legal_entity_id: string | null
          monthly_salary: number | null
          must_change_password: boolean
          phone: string | null
          preferred_lang: string
          profile_image_url: string | null
          store_id: string | null
          user_id: string | null
          workplace: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          created_at?: string | null
          email?: string | null
          employment_type?: string
          first_name: string
          hourly_rate?: number | null
          id?: string
          last_name: string
          legal_entity_id?: string | null
          monthly_salary?: number | null
          must_change_password?: boolean
          phone?: string | null
          preferred_lang?: string
          profile_image_url?: string | null
          store_id?: string | null
          user_id?: string | null
          workplace?: string | null
        }
        Update: {
          age?: number | null
          created_at?: string | null
          email?: string | null
          employment_type?: string
          first_name?: string
          hourly_rate?: number | null
          id?: string
          last_name?: string
          legal_entity_id?: string | null
          monthly_salary?: number | null
          must_change_password?: boolean
          phone?: string | null
          preferred_lang?: string
          profile_image_url?: string | null
          store_id?: string | null
          user_id?: string | null
          workplace?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      staff_cost_rates: {
        Row: {
          cost_per_hour: number
          created_at: string
          id: string
          legal_entity_id: string
          note: string | null
          store_id: string | null
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          cost_per_hour: number
          created_at?: string
          id?: string
          legal_entity_id: string
          note?: string | null
          store_id?: string | null
          updated_at?: string
          valid_from: string
        }
        Update: {
          cost_per_hour?: number
          created_at?: string
          id?: string
          legal_entity_id?: string
          note?: string | null
          store_id?: string | null
          updated_at?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_cost_rates_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "staff_cost_rates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_cost_rates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_cost_rates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      staff_feedback: {
        Row: {
          category: string | null
          handled: boolean
          id: string
          message: string | null
          received_at: string
          recipient_id: string | null
          sender_phone: string
          store_id: string | null
          task_id: number | null
          twilio_message_sid: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          handled?: boolean
          id?: string
          message?: string | null
          received_at?: string
          recipient_id?: string | null
          sender_phone: string
          store_id?: string | null
          task_id?: number | null
          twilio_message_sid: string
        }
        Update: {
          category?: string | null
          handled?: boolean
          id?: string
          message?: string | null
          received_at?: string
          recipient_id?: string | null
          sender_phone?: string
          store_id?: string | null
          task_id?: number | null
          twilio_message_sid?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_feedback_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "notification_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_feedback_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_feedback_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_feedback_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_feedback_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "ai_uppgifter"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_planned_shifts: {
        Row: {
          created_at: string
          end_time: string
          id: string
          note: string | null
          shift_date: string
          staff_id: string
          start_time: string
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          note?: string | null
          shift_date: string
          staff_id: string
          start_time: string
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          note?: string | null
          shift_date?: string
          staff_id?: string
          start_time?: string
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_planned_shifts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_planned_shifts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_planned_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_planned_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_planned_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      staff_salary_history: {
        Row: {
          created_at: string
          created_by: string | null
          employment_type: string
          hourly_rate: number | null
          id: string
          monthly_salary: number | null
          note: string | null
          staff_id: string
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employment_type?: string
          hourly_rate?: number | null
          id?: string
          monthly_salary?: number | null
          note?: string | null
          staff_id: string
          updated_at?: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employment_type?: string
          hourly_rate?: number | null
          id?: string
          monthly_salary?: number | null
          note?: string | null
          staff_id?: string
          updated_at?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_salary_history_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_salary_history_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shift_edits: {
        Row: {
          created_at: string
          edited_by: string | null
          edited_by_name: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_by?: string | null
          edited_by_name?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          shift_id: string
        }
        Update: {
          created_at?: string
          edited_by?: string | null
          edited_by_name?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shift_edits_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shifts: {
        Row: {
          clocked_in_at: string
          clocked_out_at: string | null
          created_at: string
          id: string
          pk_logged_time_id: string | null
          source: string
          staff_id: string
          store_id: string | null
          time_entry_in_id: string | null
          time_entry_out_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clocked_in_at?: string
          clocked_out_at?: string | null
          created_at?: string
          id?: string
          pk_logged_time_id?: string | null
          source?: string
          staff_id: string
          store_id?: string | null
          time_entry_in_id?: string | null
          time_entry_out_id?: string | null
          updated_at?: string
        }
        Update: {
          clocked_in_at?: string
          clocked_out_at?: string | null
          created_at?: string
          id?: string
          pk_logged_time_id?: string | null
          source?: string
          staff_id?: string
          store_id?: string | null
          time_entry_in_id?: string | null
          time_entry_out_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shifts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_shifts_time_entry_in_id_fkey"
            columns: ["time_entry_in_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_time_entry_out_id_fkey"
            columns: ["time_entry_out_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      staffing_needs: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          id: string
          note: string | null
          required_count: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          id?: string
          note?: string | null
          required_count?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          note?: string | null
          required_count?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staffing_needs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staffing_needs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staffing_needs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      stock_count_lines: {
        Row: {
          comment: string | null
          counted_at: string | null
          counted_by: string | null
          counted_qty: number | null
          created_at: string
          id: string
          location_id: string | null
          lot_id: string | null
          product_id: string
          quality: string | null
          session_id: string
          system_qty: number | null
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          counted_at?: string | null
          counted_by?: string | null
          counted_qty?: number | null
          created_at?: string
          id?: string
          location_id?: string | null
          lot_id?: string | null
          product_id: string
          quality?: string | null
          session_id: string
          system_qty?: number | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          comment?: string | null
          counted_at?: string | null
          counted_by?: string | null
          counted_qty?: number | null
          created_at?: string
          id?: string
          location_id?: string | null
          lot_id?: string | null
          product_id?: string
          quality?: string | null
          session_id?: string
          system_qty?: number | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_count_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_count_lines_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "stock_count_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "stock_count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_count_sessions: {
        Row: {
          category_done: NonNullable<Json>
          claimed_by: string | null
          count_date: string
          created_at: string
          created_by: string | null
          filled_by: string | null
          finished_at: string | null
          handed_to: string | null
          id: string
          label: string | null
          last_activity_at: string | null
          location_id: string | null
          locked_at: string | null
          locked_by: string | null
          note: string | null
          started_at: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_done?: NonNullable<Json>
          claimed_by?: string | null
          count_date?: string
          created_at?: string
          created_by?: string | null
          filled_by?: string | null
          finished_at?: string | null
          handed_to?: string | null
          id?: string
          label?: string | null
          last_activity_at?: string | null
          location_id?: string | null
          locked_at?: string | null
          locked_by?: string | null
          note?: string | null
          started_at?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          category_done?: NonNullable<Json>
          claimed_by?: string | null
          count_date?: string
          created_at?: string
          created_by?: string | null
          filled_by?: string | null
          finished_at?: string | null
          handed_to?: string | null
          id?: string
          label?: string | null
          last_activity_at?: string | null
          location_id?: string | null
          locked_at?: string | null
          locked_by?: string | null
          note?: string | null
          started_at?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_count_sessions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_count_sessions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "stock_count_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_count_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      stock_flow_rules: {
        Row: {
          allowed: boolean
          created_at: string
          from_type: Database["public"]["Enums"]["location_type"]
          id: string
          note: string | null
          required_document_type: string | null
          requires_admin: boolean
          requires_reason: boolean
          to_type: Database["public"]["Enums"]["location_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          created_at?: string
          from_type: Database["public"]["Enums"]["location_type"]
          id?: string
          note?: string | null
          required_document_type?: string | null
          requires_admin?: boolean
          requires_reason?: boolean
          to_type: Database["public"]["Enums"]["location_type"]
          updated_at?: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          from_type?: Database["public"]["Enums"]["location_type"]
          id?: string
          note?: string | null
          required_document_type?: string | null
          requires_admin?: boolean
          requires_reason?: boolean
          to_type?: Database["public"]["Enums"]["location_type"]
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          fx_rate: number | null
          id: string
          legal_entity_id: string | null
          location_id: string
          lot_id: string | null
          movement_type: string
          note: string | null
          product_id: string
          quantity_kg: number
          quantity_pieces: number | null
          reference_id: string | null
          reference_line_id: string | null
          reference_type: string | null
          source_currency: string | null
          unit_cost: number | null
          unit_cost_source: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fx_rate?: number | null
          id?: string
          legal_entity_id?: string | null
          location_id: string
          lot_id?: string | null
          movement_type: string
          note?: string | null
          product_id: string
          quantity_kg: number
          quantity_pieces?: number | null
          reference_id?: string | null
          reference_line_id?: string | null
          reference_type?: string | null
          source_currency?: string | null
          unit_cost?: number | null
          unit_cost_source?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fx_rate?: number | null
          id?: string
          legal_entity_id?: string | null
          location_id?: string
          lot_id?: string | null
          movement_type?: string
          note?: string | null
          product_id?: string
          quantity_kg?: number
          quantity_pieces?: number | null
          reference_id?: string | null
          reference_line_id?: string | null
          reference_type?: string | null
          source_currency?: string | null
          unit_cost?: number | null
          unit_cost_source?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "stock_movements_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_negative_flags: {
        Row: {
          ack_note: string | null
          acknowledged_at: string | null
          acknowledged_by: string | null
          created_at: string
          driver_note: string | null
          id: string
          location_id: string
          movement_id: string | null
          movement_qty: number | null
          movement_type: string | null
          product_id: string
          resulting_qty: number
          suggested_lot_id: string | null
        }
        ComputedFields: never
        Insert: {
          ack_note?: string | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          driver_note?: string | null
          id?: string
          location_id: string
          movement_id?: string | null
          movement_qty?: number | null
          movement_type?: string | null
          product_id: string
          resulting_qty: number
          suggested_lot_id?: string | null
        }
        Update: {
          ack_note?: string | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          driver_note?: string | null
          id?: string
          location_id?: string
          movement_id?: string | null
          movement_qty?: number | null
          movement_type?: string | null
          product_id?: string
          resulting_qty?: number
          suggested_lot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_negative_flags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_negative_flags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["fix_movement_id"]
          },
          {
            foreignKeyName: "stock_negative_flags_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_suggested_lot_id_fkey"
            columns: ["suggested_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "stock_negative_flags_suggested_lot_id_fkey"
            columns: ["suggested_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reconciliation_runs: {
        Row: {
          checked_rows: number
          created_at: string
          details: NonNullable<Json>
          diff_count: number
          id: string
          ran_at: string
          source: string
        }
        ComputedFields: never
        Insert: {
          checked_rows?: number
          created_at?: string
          details?: NonNullable<Json>
          diff_count?: number
          id?: string
          ran_at?: string
          source?: string
        }
        Update: {
          checked_rows?: number
          created_at?: string
          details?: NonNullable<Json>
          diff_count?: number
          id?: string
          ran_at?: string
          source?: string
        }
        Relationships: []
      }
      stock_transformations: {
        Row: {
          created_at: string
          id: string
          location_id: string | null
          note: string | null
          performed_at: string
          performed_by: string | null
          performed_by_name: string | null
          source_lot_id: string | null
          source_product_id: string | null
          source_quantity: number
          store_id: string | null
          target_lot_id: string | null
          target_packages: number | null
          target_product_id: string | null
          target_quantity: number
          transform_kind: string
          updated_at: string
          waste_quantity: number
          waste_reason: string | null
          yield_pct: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_id?: string | null
          note?: string | null
          performed_at?: string
          performed_by?: string | null
          performed_by_name?: string | null
          source_lot_id?: string | null
          source_product_id?: string | null
          source_quantity?: number
          store_id?: string | null
          target_lot_id?: string | null
          target_packages?: number | null
          target_product_id?: string | null
          target_quantity?: number
          transform_kind?: string
          updated_at?: string
          waste_quantity?: number
          waste_reason?: string | null
          yield_pct?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string | null
          note?: string | null
          performed_at?: string
          performed_by?: string | null
          performed_by_name?: string | null
          source_lot_id?: string | null
          source_product_id?: string | null
          source_quantity?: number
          store_id?: string | null
          target_lot_id?: string | null
          target_packages?: number | null
          target_product_id?: string | null
          target_quantity?: number
          transform_kind?: string
          updated_at?: string
          waste_quantity?: number
          waste_reason?: string | null
          yield_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_transformations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_transformations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "stock_transformations_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "stock_transformations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "stock_transformations_target_lot_id_fkey"
            columns: ["target_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "stock_transformations_target_lot_id_fkey"
            columns: ["target_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_target_product_id_fkey"
            columns: ["target_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transformations_target_product_id_fkey"
            columns: ["target_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_locations: {
        Row: {
          active: boolean
          category: string | null
          created_at: string | null
          description: string | null
          establishment_id: string | null
          id: string
          location_type: Database["public"]["Enums"]["location_type"] | null
          name: string
          parent_location_id: string | null
          store_id: string | null
          zone: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string | null
          description?: string | null
          establishment_id?: string | null
          id?: string
          location_type?: Database["public"]["Enums"]["location_type"] | null
          name: string
          parent_location_id?: string | null
          store_id?: string | null
          zone?: string | null
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string | null
          description?: string | null
          establishment_id?: string | null
          id?: string
          location_type?: Database["public"]["Enums"]["location_type"] | null
          name?: string
          parent_location_id?: string | null
          store_id?: string | null
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "storage_locations_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_parent_location_id_fkey"
            columns: ["parent_location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "storage_locations_parent_location_id_fkey"
            columns: ["parent_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_budget: {
        Row: {
          created_at: string
          id: string
          month: number
          other: number | null
          raw_material: number | null
          rent: number | null
          sales: number | null
          staff: number | null
          store_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: number
          other?: number | null
          raw_material?: number | null
          rent?: number | null
          sales?: number | null
          staff?: number | null
          store_id: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: number
          other?: number | null
          raw_material?: number | null
          rent?: number | null
          sales?: number | null
          staff?: number | null
          store_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_budget_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_budget_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_budget_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_cleaning_signatures: {
        Row: {
          dag: string
          id: string
          signed_at: string
          signed_by_user: string
          staff_id: string | null
          staff_name: string
          store_id: string
          undone_at: string | null
          undone_by_name: string | null
          undone_by_user: string | null
        }
        ComputedFields: never
        Insert: {
          dag: string
          id?: string
          signed_at?: string
          signed_by_user: string
          staff_id?: string | null
          staff_name: string
          store_id: string
          undone_at?: string | null
          undone_by_name?: string | null
          undone_by_user?: string | null
        }
        Update: {
          dag?: string
          id?: string
          signed_at?: string
          signed_by_user?: string
          staff_id?: string | null
          staff_name?: string
          store_id?: string
          undone_at?: string | null
          undone_by_name?: string | null
          undone_by_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_cleaning_signatures_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_cleaning_signatures_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_cleaning_signatures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_cleaning_signatures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_cleaning_signatures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_closed_days: {
        Row: {
          created_at: string
          date: string
          reason: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          reason?: string | null
          store_id: string
        }
        Update: {
          created_at?: string
          date?: string
          reason?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_closed_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_closed_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_closed_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_company_periods: {
        Row: {
          created_at: string
          id: string
          legal_entity_id: string
          note: string | null
          store_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          legal_entity_id: string
          note?: string | null
          store_id: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          legal_entity_id?: string
          note?: string | null
          store_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_company_periods_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "store_company_periods_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_company_periods_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_company_periods_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_configs: {
        Row: {
          channel: string
          id: string
          key: string
          store_id: string | null
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          channel: string
          id?: string
          key: string
          store_id?: string | null
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          channel?: string
          id?: string
          key?: string
          store_id?: string | null
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      store_fixed_costs: {
        Row: {
          amount_per_month: number
          cost_type: string
          created_at: string
          currency: string
          id: string
          note: string | null
          store_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          amount_per_month: number
          cost_type: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          store_id: string
          updated_at?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          amount_per_month?: number
          cost_type?: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          store_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_fixed_costs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_fixed_costs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_fixed_costs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_opening_hours: {
        Row: {
          close_time: string | null
          closed: boolean
          created_at: string
          id: string
          open_time: string | null
          store_id: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          closed?: boolean
          created_at?: string
          id?: string
          open_time?: string | null
          store_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          close_time?: string | null
          closed?: boolean
          created_at?: string
          id?: string
          open_time?: string | null
          store_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_opening_hours_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_opening_hours_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_opening_hours_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_order_blocks: {
        Row: {
          blocked_until: string
          created_at: string
          product_id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_until: string
          created_at?: string
          product_id: string
          reason?: string | null
        }
        Update: {
          blocked_until?: string
          created_at?: string
          product_id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_order_blocks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_order_blocks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_order_invoice_basis: {
        Row: {
          amount_ex_vat: number
          buyer_legal_entity_id: string
          created_at: string
          currency: string
          id: string
          note: string | null
          order_id: string
          seller_legal_entity_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ex_vat?: number
          buyer_legal_entity_id: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          order_id: string
          seller_legal_entity_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_ex_vat?: number
          buyer_legal_entity_id?: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          order_id?: string
          seller_legal_entity_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_order_invoice_basis_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "store_replenishment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      store_order_settings: {
        Row: {
          approval_cutoff_hours: number
          created_at: string
          id: string
          max_catering_per_day: number
          max_deliveries_per_slot: number
          opening_hours: NonNullable<Json>
          replenish_auto_send_time: string
          replenish_send_role: string
          require_web_pickup_approval: boolean
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_cutoff_hours?: number
          created_at?: string
          id?: string
          max_catering_per_day?: number
          max_deliveries_per_slot?: number
          opening_hours?: NonNullable<Json>
          replenish_auto_send_time?: string
          replenish_send_role?: string
          require_web_pickup_approval?: boolean
          store_id: string
          updated_at?: string
        }
        Update: {
          approval_cutoff_hours?: number
          created_at?: string
          id?: string
          max_catering_per_day?: number
          max_deliveries_per_slot?: number
          opening_hours?: NonNullable<Json>
          replenish_auto_send_time?: string
          replenish_send_role?: string
          require_web_pickup_approval?: boolean
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_order_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_order_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_order_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_replenishment_lines: {
        Row: {
          comment: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          dispatch_key: string | null
          id: string
          line_status: string
          order_id: string
          product_id: string
          quantity_confirmed: number | null
          quantity_ordered: number
          quantity_received: number | null
          quantity_shipped: number | null
          receive_deviation_note: string | null
          rejection_reason: string | null
          source: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          dispatch_key?: string | null
          id?: string
          line_status?: string
          order_id: string
          product_id: string
          quantity_confirmed?: number | null
          quantity_ordered: number
          quantity_received?: number | null
          quantity_shipped?: number | null
          receive_deviation_note?: string | null
          rejection_reason?: string | null
          source?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          dispatch_key?: string | null
          id?: string
          line_status?: string
          order_id?: string
          product_id?: string
          quantity_confirmed?: number | null
          quantity_ordered?: number
          quantity_received?: number | null
          quantity_shipped?: number | null
          receive_deviation_note?: string | null
          rejection_reason?: string | null
          source?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_replenishment_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "store_replenishment_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_replenishment_orders: {
        Row: {
          auto_sent: boolean
          cancelled_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          dispatched_at: string | null
          id: string
          intercompany: boolean
          note: string | null
          order_number: string
          received_at: string | null
          sent_at: string | null
          sent_by: string | null
          status: string
          store_id: string
          supplier: string
          updated_at: string
          wanted_date: string
        }
        ComputedFields: never
        Insert: {
          auto_sent?: boolean
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          dispatched_at?: string | null
          id?: string
          intercompany?: boolean
          note?: string | null
          order_number: string
          received_at?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          store_id: string
          supplier?: string
          updated_at?: string
          wanted_date: string
        }
        Update: {
          auto_sent?: boolean
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          dispatched_at?: string | null
          id?: string
          intercompany?: boolean
          note?: string | null
          order_number?: string
          received_at?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          store_id?: string
          supplier?: string
          updated_at?: string
          wanted_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_replenishment_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_replenishment_picks: {
        Row: {
          created_at: string
          dispatched: boolean
          id: string
          line_id: string
          lot_id: string | null
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dispatched?: boolean
          id?: string
          line_id: string
          lot_id?: string | null
          quantity: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          dispatched?: boolean
          id?: string
          line_id?: string
          lot_id?: string | null
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_replenishment_picks_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "store_replenishment_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_replenishment_picks_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "store_replenishment_picks_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      store_resource_mappings: {
        Row: {
          created_at: string
          id: string
          requirement_id: string
          resource_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          requirement_id: string
          resource_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          requirement_id?: string
          resource_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_resource_mappings_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "task_resource_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_resource_mappings_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
        ]
      }
      store_sidebar_prefs: {
        Row: {
          created_at: string
          hidden: boolean
          id: string
          nav_url: string
          sort_order: number | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hidden?: boolean
          id?: string
          nav_url: string
          sort_order?: number | null
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          hidden?: boolean
          id?: string
          nav_url?: string
          sort_order?: number | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_sidebar_prefs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_sidebar_prefs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_sidebar_prefs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_sidebar_sections: {
        Row: {
          created_at: string
          id: string
          label: string | null
          section_key: string
          sort_order: number | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          section_key: string
          sort_order?: number | null
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          section_key?: string
          sort_order?: number | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_sidebar_sections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_sidebar_sections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_sidebar_sections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_special_days: {
        Row: {
          close_time: string | null
          closed: boolean
          created_at: string
          day: string
          id: string
          note: string | null
          open_time: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          closed?: boolean
          created_at?: string
          day: string
          id?: string
          note?: string | null
          open_time?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          close_time?: string | null
          closed?: boolean
          created_at?: string
          day?: string
          id?: string
          note?: string | null
          open_time?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_special_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_special_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_special_days_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_targets: {
        Row: {
          created_at: string | null
          id: number
          iso_week: number
          iso_year: number
          source: string | null
          store_id: string
          target_sales_ex_vat: number | null
          target_staff_cost_pct: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: never
          iso_week: number
          iso_year: number
          source?: string | null
          store_id: string
          target_sales_ex_vat?: number | null
          target_staff_cost_pct?: number | null
        }
        Update: {
          created_at?: string | null
          id?: never
          iso_week?: number
          iso_year?: number
          source?: string | null
          store_id?: string
          target_sales_ex_vat?: number | null
          target_staff_cost_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "store_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      store_weather_daily: {
        Row: {
          created_at: string
          fetched_at: string
          id: string
          precipitation_mm: number | null
          source: string
          store_id: string
          temp_max: number | null
          temp_min: number | null
          weather_code: number | null
          weather_date: string
          weather_text: string | null
          windspeed_max: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at?: string
          id?: string
          precipitation_mm?: number | null
          source?: string
          store_id: string
          temp_max?: number | null
          temp_min?: number | null
          weather_code?: number | null
          weather_date: string
          weather_text?: string | null
          windspeed_max?: number | null
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: string
          precipitation_mm?: number | null
          source?: string
          store_id?: string
          temp_max?: number | null
          temp_min?: number | null
          weather_code?: number | null
          weather_date?: string
          weather_text?: string | null
          windspeed_max?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "store_weather_daily_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "store_weather_daily_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_weather_daily_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      stores: {
        Row: {
          active: boolean
          address: string | null
          booking_closed_message: string | null
          booking_note: string | null
          booking_open: boolean
          city: string
          clock_active_from: string | null
          country: string
          created_at: string | null
          currency: string
          establishment_id: string | null
          fortnox_cost_center: string | null
          fortnox_customer_number: string | null
          geocoded_at: string | null
          haccp_brine_ph_max: number | null
          haccp_brine_ph_min: number | null
          haccp_covers_store_ids: string[]
          haccp_deputy_staff_id: string | null
          haccp_responsible_staff_id: string | null
          haccp_signoff_from: string | null
          haccp_signoff_required: boolean
          hours: string | null
          id: string
          inventory_location_id: string | null
          is_wholesale: boolean | null
          latitude: number | null
          legal_entity_id: string
          locale: string
          logo_url: string | null
          longitude: number | null
          manager: string | null
          name: string
          phone: string | null
          pos_enabled: boolean
          price_tier_id: string | null
          region: string | null
          region_country: string | null
          requires_identification_mark: boolean
          slug: string
          sqm: number | null
          store_code: string | null
          unit_type: string
          voice_report_enabled: boolean
          weather_timezone: string | null
          week_last_open_dow: number
          weekly_report_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          booking_closed_message?: string | null
          booking_note?: string | null
          booking_open?: boolean
          city: string
          clock_active_from?: string | null
          country: string
          created_at?: string | null
          currency: string
          establishment_id?: string | null
          fortnox_cost_center?: string | null
          fortnox_customer_number?: string | null
          geocoded_at?: string | null
          haccp_brine_ph_max?: number | null
          haccp_brine_ph_min?: number | null
          haccp_covers_store_ids?: string[]
          haccp_deputy_staff_id?: string | null
          haccp_responsible_staff_id?: string | null
          haccp_signoff_from?: string | null
          haccp_signoff_required?: boolean
          hours?: string | null
          id?: string
          inventory_location_id?: string | null
          is_wholesale?: boolean | null
          latitude?: number | null
          legal_entity_id: string
          locale: string
          logo_url?: string | null
          longitude?: number | null
          manager?: string | null
          name: string
          phone?: string | null
          pos_enabled?: boolean
          price_tier_id?: string | null
          region?: string | null
          region_country?: string | null
          requires_identification_mark?: boolean
          slug: string
          sqm?: number | null
          store_code?: string | null
          unit_type?: string
          voice_report_enabled?: boolean
          weather_timezone?: string | null
          week_last_open_dow?: number
          weekly_report_enabled?: boolean
        }
        Update: {
          active?: boolean
          address?: string | null
          booking_closed_message?: string | null
          booking_note?: string | null
          booking_open?: boolean
          city?: string
          clock_active_from?: string | null
          country?: string
          created_at?: string | null
          currency?: string
          establishment_id?: string | null
          fortnox_cost_center?: string | null
          fortnox_customer_number?: string | null
          geocoded_at?: string | null
          haccp_brine_ph_max?: number | null
          haccp_brine_ph_min?: number | null
          haccp_covers_store_ids?: string[]
          haccp_deputy_staff_id?: string | null
          haccp_responsible_staff_id?: string | null
          haccp_signoff_from?: string | null
          haccp_signoff_required?: boolean
          hours?: string | null
          id?: string
          inventory_location_id?: string | null
          is_wholesale?: boolean | null
          latitude?: number | null
          legal_entity_id?: string
          locale?: string
          logo_url?: string | null
          longitude?: number | null
          manager?: string | null
          name?: string
          phone?: string | null
          pos_enabled?: boolean
          price_tier_id?: string | null
          region?: string | null
          region_country?: string | null
          requires_identification_mark?: boolean
          slug?: string
          sqm?: number | null
          store_code?: string | null
          unit_type?: string
          voice_report_enabled?: boolean
          weather_timezone?: string | null
          week_last_open_dow?: number
          weekly_report_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "stores_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_inventory_location_id_fkey"
            columns: ["inventory_location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stores_inventory_location_id_fkey"
            columns: ["inventory_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "stores_price_tier_id_fkey"
            columns: ["price_tier_id"]
            isOneToOne: false
            referencedRelation: "price_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      suitability_responses: {
        Row: {
          id: string
          is_18_plus: boolean
          is_not_us_person: boolean
          submitted_at: string
          understands_no_deposit_guarantee: boolean
          understands_risk: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_18_plus?: boolean
          is_not_us_person?: boolean
          submitted_at?: string
          understands_no_deposit_guarantee?: boolean
          understands_risk?: boolean
          user_id: string
        }
        Update: {
          id?: string
          is_18_plus?: boolean
          is_not_us_person?: boolean
          submitted_at?: string
          understands_no_deposit_guarantee?: boolean
          understands_risk?: boolean
          user_id?: string
        }
        Relationships: []
      }
      sumup_cashiers: {
        Row: {
          first_seen_at: string
          label: string | null
          last_seen_at: string
          merchant_code: string
          sale_count: number
          shared: boolean
          staff_id: string | null
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_seen_at: string
          label?: string | null
          last_seen_at: string
          merchant_code: string
          sale_count?: number
          shared?: boolean
          staff_id?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          first_seen_at?: string
          label?: string | null
          last_seen_at?: string
          merchant_code?: string
          sale_count?: number
          shared?: boolean
          staff_id?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_cashiers_merchant_code_fkey"
            columns: ["merchant_code"]
            isOneToOne: false
            referencedRelation: "sumup_merchants"
            referencedColumns: ["merchant_code"]
          },
          {
            foreignKeyName: "sumup_cashiers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sumup_cashiers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      sumup_catalog_audits: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          details: NonNullable<Json>
          id: string
          legal_entity_id: string | null
          matched_count: number
          merchant_code: string
          missing_in_erp_count: number
          missing_in_pos_count: number
          missing_sku_count: number
          outside_pos_count: number
          price_diff_count: number
          row_count: number
          source_filename: string | null
          store_id: string | null
          unit_diff_count: number
          updated_at: string
          vat_diff_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          details?: NonNullable<Json>
          id?: string
          legal_entity_id?: string | null
          matched_count?: number
          merchant_code: string
          missing_in_erp_count?: number
          missing_in_pos_count?: number
          missing_sku_count?: number
          outside_pos_count?: number
          price_diff_count?: number
          row_count?: number
          source_filename?: string | null
          store_id?: string | null
          unit_diff_count?: number
          updated_at?: string
          vat_diff_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          details?: NonNullable<Json>
          id?: string
          legal_entity_id?: string | null
          matched_count?: number
          merchant_code?: string
          missing_in_erp_count?: number
          missing_in_pos_count?: number
          missing_sku_count?: number
          outside_pos_count?: number
          price_diff_count?: number
          row_count?: number
          source_filename?: string | null
          store_id?: string | null
          unit_diff_count?: number
          updated_at?: string
          vat_diff_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "sumup_catalog_audits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "sumup_catalog_audits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sumup_catalog_audits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      sumup_catalog_categories: {
        Row: {
          category: string
          in_pos: boolean
          note: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          in_pos?: boolean
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          in_pos?: boolean
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sumup_catalog_runs: {
        Row: {
          actor: string
          details: Json | null
          excluded: Json | null
          file_sha256: string | null
          finished_at: string | null
          id: string
          kind: string
          merchant_code: string
          message: string | null
          rows: number | null
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          details?: Json | null
          excluded?: Json | null
          file_sha256?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          merchant_code: string
          message?: string | null
          rows?: number | null
          started_at?: string
          status: string
        }
        Update: {
          actor?: string
          details?: Json | null
          excluded?: Json | null
          file_sha256?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          merchant_code?: string
          message?: string | null
          rows?: number | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_catalog_runs_merchant_code_fkey"
            columns: ["merchant_code"]
            isOneToOne: false
            referencedRelation: "sumup_merchants"
            referencedColumns: ["merchant_code"]
          },
        ]
      }
      sumup_catalog_snapshot_rows: {
        Row: {
          barcode: string | null
          category: string | null
          first_seen_at: string
          item_id: string
          item_name: string | null
          merchant_code: string
          price: string | null
          raw: NonNullable<Json>
          seen_at: string
          sku_norm: string | null
          sku_raw: string | null
          snapshot_id: string
          tax_rate: string | null
          unit: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          category?: string | null
          first_seen_at?: string
          item_id: string
          item_name?: string | null
          merchant_code: string
          price?: string | null
          raw: NonNullable<Json>
          seen_at?: string
          sku_norm?: string | null
          sku_raw?: string | null
          snapshot_id: string
          tax_rate?: string | null
          unit?: string | null
          variant_id: string
        }
        Update: {
          barcode?: string | null
          category?: string | null
          first_seen_at?: string
          item_id?: string
          item_name?: string | null
          merchant_code?: string
          price?: string | null
          raw?: NonNullable<Json>
          seen_at?: string
          sku_norm?: string | null
          sku_raw?: string | null
          snapshot_id?: string
          tax_rate?: string | null
          unit?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_catalog_snapshot_rows_merchant_code_fkey"
            columns: ["merchant_code"]
            isOneToOne: false
            referencedRelation: "sumup_merchants"
            referencedColumns: ["merchant_code"]
          },
        ]
      }
      sumup_events: {
        Row: {
          attempts: number
          event_type: string
          external_id: string
          id: string
          last_error: string | null
          merchant_code: string
          occurred_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          receipt_payload: Json | null
          received_at: string
          status: string
          test_mode: boolean
          transaction_code: string | null
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          event_type?: string
          external_id: string
          id?: string
          last_error?: string | null
          merchant_code: string
          occurred_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          receipt_payload?: Json | null
          received_at?: string
          status?: string
          test_mode?: boolean
          transaction_code?: string | null
          transaction_id?: string | null
        }
        Update: {
          attempts?: number
          event_type?: string
          external_id?: string
          id?: string
          last_error?: string | null
          merchant_code?: string
          occurred_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          receipt_payload?: Json | null
          received_at?: string
          status?: string
          test_mode?: boolean
          transaction_code?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sumup_events_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pos_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      sumup_merchants: {
        Row: {
          active: boolean
          api_key_env: string
          catalog_robot_enabled: boolean
          created_at: string
          currency: string
          external_payment_means: string
          fail_streak: number
          id: string
          label: string | null
          last_catalog_import_at: string | null
          last_catalog_import_status: string | null
          last_error: string | null
          last_polled_at: string | null
          last_success_at: string | null
          last_transaction_at: string | null
          legal_entity_id: string
          merchant_code: string
          sales_sync_from: string
          store_id: string
          test_mode: boolean
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          api_key_env?: string
          catalog_robot_enabled?: boolean
          created_at?: string
          currency?: string
          external_payment_means?: string
          fail_streak?: number
          id?: string
          label?: string | null
          last_catalog_import_at?: string | null
          last_catalog_import_status?: string | null
          last_error?: string | null
          last_polled_at?: string | null
          last_success_at?: string | null
          last_transaction_at?: string | null
          legal_entity_id: string
          merchant_code: string
          sales_sync_from?: string
          store_id: string
          test_mode?: boolean
          timezone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          api_key_env?: string
          catalog_robot_enabled?: boolean
          created_at?: string
          currency?: string
          external_payment_means?: string
          fail_streak?: number
          id?: string
          label?: string | null
          last_catalog_import_at?: string | null
          last_catalog_import_status?: string | null
          last_error?: string | null
          last_polled_at?: string | null
          last_success_at?: string | null
          last_transaction_at?: string | null
          legal_entity_id?: string
          merchant_code?: string
          sales_sync_from?: string
          store_id?: string
          test_mode?: boolean
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_merchants_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "sumup_merchants_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "sumup_merchants_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sumup_merchants_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      sumup_payouts: {
        Row: {
          amount_minor: number
          currency: string
          fee_minor: number
          fetched_at: string
          merchant_code: string
          payout_date: string
          payout_id: string
          raw: NonNullable<Json>
          status: string
          transaction_count: number | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          currency: string
          fee_minor: number
          fetched_at?: string
          merchant_code: string
          payout_date: string
          payout_id: string
          raw?: NonNullable<Json>
          status: string
          transaction_count?: number | null
        }
        Update: {
          amount_minor?: number
          currency?: string
          fee_minor?: number
          fetched_at?: string
          merchant_code?: string
          payout_date?: string
          payout_id?: string
          raw?: NonNullable<Json>
          status?: string
          transaction_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sumup_payouts_merchant_code_fkey"
            columns: ["merchant_code"]
            isOneToOne: false
            referencedRelation: "sumup_merchants"
            referencedColumns: ["merchant_code"]
          },
        ]
      }
      sumup_poll_runs: {
        Row: {
          changes_since: string | null
          duplicate_count: number
          error_code: string | null
          error_count: number
          fetched_count: number
          finished_at: string | null
          http_status: number | null
          id: string
          merchant_code: string
          message: string | null
          mode: string
          queued_count: number
          search_count: number
          started_at: string
          status: string
          test_mode: boolean
        }
        ComputedFields: never
        Insert: {
          changes_since?: string | null
          duplicate_count?: number
          error_code?: string | null
          error_count?: number
          fetched_count?: number
          finished_at?: string | null
          http_status?: number | null
          id?: string
          merchant_code: string
          message?: string | null
          mode?: string
          queued_count?: number
          search_count?: number
          started_at?: string
          status?: string
          test_mode?: boolean
        }
        Update: {
          changes_since?: string | null
          duplicate_count?: number
          error_code?: string | null
          error_count?: number
          fetched_count?: number
          finished_at?: string | null
          http_status?: number | null
          id?: string
          merchant_code?: string
          message?: string | null
          mode?: string
          queued_count?: number
          search_count?: number
          started_at?: string
          status?: string
          test_mode?: boolean
        }
        Relationships: []
      }
      sumup_product_map: {
        Row: {
          catalog_reference: string | null
          confirmed_by: string | null
          created_at: string
          erp_name: string | null
          external_name: string
          external_name_key: string | null
          external_sku: string | null
          id: string
          last_seen_at: string
          merchant_code: string | null
          not_stocked: boolean
          pos_category: string | null
          product_id: string | null
          unit: string | null
          unmatched_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_reference?: string | null
          confirmed_by?: string | null
          created_at?: string
          erp_name?: string | null
          external_name: string
          external_name_key?: never
          external_sku?: string | null
          id?: string
          last_seen_at?: string
          merchant_code?: string | null
          not_stocked?: boolean
          pos_category?: string | null
          product_id?: string | null
          unit?: string | null
          unmatched_count?: number
          updated_at?: string
        }
        Update: {
          catalog_reference?: string | null
          confirmed_by?: string | null
          created_at?: string
          erp_name?: string | null
          external_name?: string
          external_name_key?: never
          external_sku?: string | null
          id?: string
          last_seen_at?: string
          merchant_code?: string | null
          not_stocked?: boolean
          pos_category?: string | null
          product_id?: string | null
          unit?: string | null
          unmatched_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sumup_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      sumup_reconciliations: {
        Row: {
          created_at: string
          currency: string
          diff_minor: number
          id: string
          local_count: number
          local_total_minor: number
          merchant_code: string
          message: string | null
          missing_external_ids: NonNullable<Json>
          receipt_filled_count: number
          recon_date: string
          refetched_count: number
          status: string
          sumup_count: number
          sumup_total_minor: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          diff_minor?: number
          id?: string
          local_count?: number
          local_total_minor?: number
          merchant_code: string
          message?: string | null
          missing_external_ids?: NonNullable<Json>
          receipt_filled_count?: number
          recon_date: string
          refetched_count?: number
          status?: string
          sumup_count?: number
          sumup_total_minor?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          diff_minor?: number
          id?: string
          local_count?: number
          local_total_minor?: number
          merchant_code?: string
          message?: string | null
          missing_external_ids?: NonNullable<Json>
          receipt_filled_count?: number
          recon_date?: string
          refetched_count?: number
          status?: string
          sumup_count?: number
          sumup_total_minor?: number
          updated_at?: string
        }
        Relationships: []
      }
      sumup_robot_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          label: string
          last_used_at: string | null
          merchant_code: string | null
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          last_used_at?: string | null
          merchant_code?: string | null
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          last_used_at?: string | null
          merchant_code?: string | null
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "sumup_robot_tokens_merchant_code_fkey"
            columns: ["merchant_code"]
            isOneToOne: false
            referencedRelation: "sumup_merchants"
            referencedColumns: ["merchant_code"]
          },
        ]
      }
      supplier_article_map: {
        Row: {
          created_at: string
          id: string
          product_id: string
          supplier_article_no: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          supplier_article_no: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          supplier_article_no?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_article_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_article_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_article_map_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_documents: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          currency: string | null
          delivery_date: string | null
          doc_type: string
          document_date: string | null
          document_number: string | null
          duplicate_of: string | null
          file_hash: string | null
          file_name: string | null
          id: string
          legal_entity_id: string | null
          message_id: string | null
          mime_type: string | null
          parse_error: string | null
          parse_status: string
          parsed: Json | null
          purchase_report_id: string | null
          reject_reason: string | null
          status: string
          storage_path: string
          supplier_id: string | null
          total_ex_vat: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string | null
          delivery_date?: string | null
          doc_type?: string
          document_date?: string | null
          document_number?: string | null
          duplicate_of?: string | null
          file_hash?: string | null
          file_name?: string | null
          id?: string
          legal_entity_id?: string | null
          message_id?: string | null
          mime_type?: string | null
          parse_error?: string | null
          parse_status?: string
          parsed?: Json | null
          purchase_report_id?: string | null
          reject_reason?: string | null
          status?: string
          storage_path: string
          supplier_id?: string | null
          total_ex_vat?: number | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          currency?: string | null
          delivery_date?: string | null
          doc_type?: string
          document_date?: string | null
          document_number?: string | null
          duplicate_of?: string | null
          file_hash?: string | null
          file_name?: string | null
          id?: string
          legal_entity_id?: string | null
          message_id?: string | null
          mime_type?: string | null
          parse_error?: string | null
          parse_status?: string
          parsed?: Json | null
          purchase_report_id?: string | null
          reject_reason?: string | null
          status?: string
          storage_path?: string
          supplier_id?: string | null
          total_ex_vat?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_documents_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "supplier_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "mail_intake_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_purchase_report_id_fkey"
            columns: ["purchase_report_id"]
            isOneToOne: false
            referencedRelation: "purchase_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_documents_supplier_id_fkey"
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
          contact_person: string | null
          country: string | null
          created_at: string | null
          currency: string
          email: string | null
          id: string
          is_intercompany: boolean
          name: string
          phone: string | null
          supplier_type: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string | null
          currency?: string
          email?: string | null
          id?: string
          is_intercompany?: boolean
          name: string
          phone?: string | null
          supplier_type?: string | null
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string | null
          currency?: string
          email?: string | null
          id?: string
          is_intercompany?: boolean
          name?: string
          phone?: string | null
          supplier_type?: string | null
        }
        Relationships: []
      }
      system_checks: {
        Row: {
          check_name: string
          count: number | null
          details: Json | null
          id: number
          run_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          check_name: string
          count?: number | null
          details?: Json | null
          id?: never
          run_at?: string | null
          status: string
        }
        Update: {
          check_name?: string
          count?: number | null
          details?: Json | null
          id?: never
          run_at?: string | null
          status?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      task_categories: {
        Row: {
          active: boolean
          color: string
          created_at: string
          icon: string | null
          id: string
          name: string
          sort_order: number
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          sort_order?: number
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          sort_order?: number
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "task_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      task_checkpoint_results: {
        Row: {
          checked: boolean
          checked_at: string
          checked_by_staff_id: string | null
          checklist_item_id: string
          checkpoint_id: string | null
          created_at: string
          id: string
          label: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          checked?: boolean
          checked_at?: string
          checked_by_staff_id?: string | null
          checklist_item_id: string
          checkpoint_id?: string | null
          created_at?: string
          id?: string
          label: string
          note?: string | null
        }
        Update: {
          checked?: boolean
          checked_at?: string
          checked_by_staff_id?: string | null
          checklist_item_id?: string
          checkpoint_id?: string | null
          created_at?: string
          id?: string
          label?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_checkpoint_results_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_checkpoint_results_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_checkpoint_results_checkpoint_id_fkey"
            columns: ["checkpoint_id"]
            isOneToOne: false
            referencedRelation: "task_checkpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      task_checkpoints: {
        Row: {
          active: boolean
          created_at: string
          id: string
          label: string
          required: boolean
          sort_order: number
          store_id: string | null
          template_item_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          label: string
          required?: boolean
          sort_order?: number
          store_id?: string | null
          template_item_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string
          required?: boolean
          sort_order?: number
          store_id?: string | null
          template_item_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_checkpoints_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_checkpoints_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      task_pauses: {
        Row: {
          checklist_item_id: string
          created_at: string
          id: string
          paused_at: string
          reason: string
          reason_note: string | null
          resumed_at: string | null
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          checklist_item_id: string
          created_at?: string
          id?: string
          paused_at?: string
          reason: string
          reason_note?: string | null
          resumed_at?: string | null
          staff_id?: string | null
        }
        Update: {
          checklist_item_id?: string
          created_at?: string
          id?: string
          paused_at?: string
          reason?: string
          reason_note?: string | null
          resumed_at?: string | null
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_pauses_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_pauses_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      task_prep_checks: {
        Row: {
          checked_at: string
          checked_by_staff_id: string | null
          checklist_item_id: string
          id: string
          item_name: string
          note: string | null
          requirement_id: string | null
          resource_id: string | null
          status: string
          step_no: number | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          checked_by_staff_id?: string | null
          checklist_item_id: string
          id?: string
          item_name: string
          note?: string | null
          requirement_id?: string | null
          resource_id?: string | null
          status?: string
          step_no?: number | null
        }
        Update: {
          checked_at?: string
          checked_by_staff_id?: string | null
          checklist_item_id?: string
          id?: string
          item_name?: string
          note?: string | null
          requirement_id?: string | null
          resource_id?: string | null
          status?: string
          step_no?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "task_prep_checks_checked_by_staff_id_fkey"
            columns: ["checked_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_prep_checks_checked_by_staff_id_fkey"
            columns: ["checked_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_prep_checks_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_prep_checks_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_prep_checks_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "task_resource_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_prep_checks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
        ]
      }
      task_resource_requirements: {
        Row: {
          checklist_item_id: string | null
          created_at: string
          id: string
          quantity_required: number | null
          required: boolean
          requirement_name: string
          requirement_type: string
          sort_order: number
          task_template_id: string | null
          updated_at: string
          usage_note: string | null
        }
        ComputedFields: never
        Insert: {
          checklist_item_id?: string | null
          created_at?: string
          id?: string
          quantity_required?: number | null
          required?: boolean
          requirement_name: string
          requirement_type?: string
          sort_order?: number
          task_template_id?: string | null
          updated_at?: string
          usage_note?: string | null
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string
          id?: string
          quantity_required?: number | null
          required?: boolean
          requirement_name?: string
          requirement_type?: string
          sort_order?: number
          task_template_id?: string | null
          updated_at?: string
          usage_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_resource_requirements_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_resource_requirements_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_resource_requirements_task_template_id_fkey"
            columns: ["task_template_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_resource_requirements_task_template_id_fkey"
            columns: ["task_template_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      task_route_snapshots: {
        Row: {
          checklist_item_id: string | null
          created_at: string
          created_by_staff_id: string | null
          id: string
          route_source: string
          route_version: number | null
          stops: NonNullable<Json>
          store_id: string | null
          template_item_id: string | null
          total_meters: number | null
          walk_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          checklist_item_id?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          route_source?: string
          route_version?: number | null
          stops?: NonNullable<Json>
          store_id?: string | null
          template_item_id?: string | null
          total_meters?: number | null
          walk_seconds?: number | null
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          route_source?: string
          route_version?: number | null
          stops?: NonNullable<Json>
          store_id?: string | null
          template_item_id?: string | null
          total_meters?: number | null
          walk_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "task_route_snapshots_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_route_snapshots_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "task_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_route_snapshots_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_route_snapshots_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      task_standard_routes: {
        Row: {
          created_at: string
          created_by_staff_id: string | null
          id: string
          route_mode: string
          stops: NonNullable<Json>
          store_id: string
          template_item_id: string
          total_meters: number | null
          updated_at: string
          version: number
          walk_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          route_mode?: string
          stops?: NonNullable<Json>
          store_id: string
          template_item_id: string
          total_meters?: number | null
          updated_at?: string
          version?: number
          walk_seconds?: number | null
        }
        Update: {
          created_at?: string
          created_by_staff_id?: string | null
          id?: string
          route_mode?: string
          stops?: NonNullable<Json>
          store_id?: string
          template_item_id?: string
          total_meters?: number | null
          updated_at?: string
          version?: number
          walk_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "task_standard_routes_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_standard_routes_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_calendar: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          estimated: boolean
          id: string
          legal_entity_code: string
          note: string | null
          tax_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date: string
          estimated?: boolean
          id?: string
          legal_entity_code: string
          note?: string | null
          tax_type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          estimated?: boolean
          id?: string
          legal_entity_code?: string
          note?: string | null
          tax_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      tax_tables: {
        Row: {
          created_at: string
          fixed_tax: number
          id: string
          income_from: number
          income_to: number | null
          percentage: number
          source_ref: string | null
          table_number: number
          tax_column: number
          tax_kind: string
          tax_year: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fixed_tax?: number
          id?: string
          income_from: number
          income_to?: number | null
          percentage?: number
          source_ref?: string | null
          table_number: number
          tax_column: number
          tax_kind?: string
          tax_year: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          fixed_tax?: number
          id?: string
          income_from?: number
          income_to?: number | null
          percentage?: number
          source_ref?: string | null
          table_number?: number
          tax_column?: number
          tax_kind?: string
          tax_year?: number
          updated_at?: string
        }
        Relationships: []
      }
      telefon_installningar: {
        Row: {
          id: boolean
          sms_vid_koppling: boolean
          uppdaterad: string
          vd_sms_nummer: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          sms_vid_koppling?: boolean
          uppdaterad?: string
          vd_sms_nummer?: string | null
        }
        Update: {
          id?: boolean
          sms_vid_koppling?: boolean
          uppdaterad?: string
          vd_sms_nummer?: string | null
        }
        Relationships: []
      }
      telefon_logg: {
        Row: {
          id: number
          orsak: string | null
          tid: string
          utfall: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          orsak?: string | null
          tid?: string
          utfall: string
        }
        Update: {
          id?: never
          orsak?: string | null
          tid?: string
          utfall?: string
        }
        Relationships: []
      }
      telefon_nycklar: {
        Row: {
          aktiv: boolean
          id: number
          nyckel_hash: string
          senast_anvand: string | null
          skapad: string
        }
        ComputedFields: never
        Insert: {
          aktiv?: boolean
          id?: never
          nyckel_hash: string
          senast_anvand?: string | null
          skapad?: string
        }
        Update: {
          aktiv?: boolean
          id?: never
          nyckel_hash?: string
          senast_anvand?: string | null
          skapad?: string
        }
        Relationships: []
      }
      telefonsamtal: {
        Row: {
          arende: string
          atgard: string
          basta_tid: string | null
          bradskande: boolean
          foretag: string | null
          id: number
          kategori: string
          namn: string
          skapad: string
          sms_status: string | null
          status: string
          telefon: string | null
          uppdaterad: string
          vd_anteckning: string | null
        }
        ComputedFields: never
        Insert: {
          arende: string
          atgard: string
          basta_tid?: string | null
          bradskande?: boolean
          foretag?: string | null
          id?: never
          kategori?: string
          namn: string
          skapad?: string
          sms_status?: string | null
          status?: string
          telefon?: string | null
          uppdaterad?: string
          vd_anteckning?: string | null
        }
        Update: {
          arende?: string
          atgard?: string
          basta_tid?: string | null
          bradskande?: boolean
          foretag?: string | null
          id?: never
          kategori?: string
          namn?: string
          skapad?: string
          sms_status?: string | null
          status?: string
          telefon?: string | null
          uppdaterad?: string
          vd_anteckning?: string | null
        }
        Relationships: []
      }
      telegram_business_connections: {
        Row: {
          business_connection_id: string
          can_reply: boolean | null
          is_enabled: boolean
          label: string | null
          telegram_user_id: number | null
          updated_at: string
          user_chat_id: number | null
        }
        ComputedFields: never
        Insert: {
          business_connection_id: string
          can_reply?: boolean | null
          is_enabled?: boolean
          label?: string | null
          telegram_user_id?: number | null
          updated_at?: string
          user_chat_id?: number | null
        }
        Update: {
          business_connection_id?: string
          can_reply?: boolean | null
          is_enabled?: boolean
          label?: string | null
          telegram_user_id?: number | null
          updated_at?: string
          user_chat_id?: number | null
        }
        Relationships: []
      }
      telegram_link_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          employee_id: string
          expires_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          employee_id: string
          expires_at?: string
          used_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
          expires_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_link_codes_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_messages: {
        Row: {
          ai_generated: boolean
          assigned_to: string | null
          body: string | null
          business_connection_id: string | null
          category: string | null
          chat_id: number
          chat_type: string | null
          conv_key: string | null
          conversation_status: string
          created_at: string
          direction: string
          employee_id: string | null
          error: string | null
          file_id: string | null
          id: string
          kind: string
          legal_entity_id: string | null
          sent_by: string | null
          status: string
          store_id: string | null
          telegram_user_id: number | null
          thread_id: number | null
          update_id: number | null
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          assigned_to?: string | null
          body?: string | null
          business_connection_id?: string | null
          category?: string | null
          chat_id: number
          chat_type?: string | null
          conv_key?: never
          conversation_status?: string
          created_at?: string
          direction: string
          employee_id?: string | null
          error?: string | null
          file_id?: string | null
          id?: string
          kind?: string
          legal_entity_id?: string | null
          sent_by?: string | null
          status?: string
          store_id?: string | null
          telegram_user_id?: number | null
          thread_id?: number | null
          update_id?: number | null
        }
        Update: {
          ai_generated?: boolean
          assigned_to?: string | null
          body?: string | null
          business_connection_id?: string | null
          category?: string | null
          chat_id?: number
          chat_type?: string | null
          conv_key?: never
          conversation_status?: string
          created_at?: string
          direction?: string
          employee_id?: string | null
          error?: string | null
          file_id?: string | null
          id?: string
          kind?: string
          legal_entity_id?: string | null
          sent_by?: string | null
          status?: string
          store_id?: string | null
          telegram_user_id?: number | null
          thread_id?: number | null
          update_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_messages_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_messages_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "telegram_messages_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_messages_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      telegram_settings: {
        Row: {
          bot_username: string
          id: boolean
          sick_reply: string
          staff_group_chat_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bot_username?: string
          id?: boolean
          sick_reply?: string
          staff_group_chat_id?: number | null
          updated_at?: string
        }
        Update: {
          bot_username?: string
          id?: boolean
          sick_reply?: string
          staff_group_chat_id?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      telegram_users: {
        Row: {
          active: boolean
          consent_at: string | null
          employee_id: string | null
          first_name: string | null
          id: string
          linked_at: string
          telegram_user_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          consent_at?: string | null
          employee_id?: string | null
          first_name?: string | null
          id?: string
          linked_at?: string
          telegram_user_id: number
          username?: string | null
        }
        Update: {
          active?: boolean
          consent_at?: string | null
          employee_id?: string | null
          first_name?: string | null
          id?: string
          linked_at?: string
          telegram_user_id?: number
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_users_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      temporary_product_archive: {
        Row: {
          archived_at: string
          prev_bookable_online: boolean | null
          product_id: string
          reason: string | null
          restore_on: string
          was_active: boolean
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          prev_bookable_online?: boolean | null
          product_id: string
          reason?: string | null
          restore_on: string
          was_active: boolean
        }
        Update: {
          archived_at?: string
          prev_bookable_online?: boolean | null
          product_id?: string
          reason?: string | null
          restore_on?: string
          was_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "temporary_product_archive_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "temporary_product_archive_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      time_allocations: {
        Row: {
          correction_reason: string | null
          corrects_allocation_id: string | null
          cost_center: string
          created_at: string
          created_by: string | null
          employee_id: string
          end_entry_id: string | null
          ended_at: string | null
          id: string
          legal_entity_id: string | null
          start_entry_id: string | null
          started_at: string
          store_id: string | null
          work_site_id: string
        }
        ComputedFields: never
        Insert: {
          correction_reason?: string | null
          corrects_allocation_id?: string | null
          cost_center: string
          created_at?: string
          created_by?: string | null
          employee_id: string
          end_entry_id?: string | null
          ended_at?: string | null
          id?: string
          legal_entity_id?: string | null
          start_entry_id?: string | null
          started_at: string
          store_id?: string | null
          work_site_id: string
        }
        Update: {
          correction_reason?: string | null
          corrects_allocation_id?: string | null
          cost_center?: string
          created_at?: string
          created_by?: string | null
          employee_id?: string
          end_entry_id?: string | null
          ended_at?: string | null
          id?: string
          legal_entity_id?: string | null
          start_entry_id?: string | null
          started_at?: string
          store_id?: string | null
          work_site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_allocations_corrects_allocation_id_fkey"
            columns: ["corrects_allocation_id"]
            isOneToOne: false
            referencedRelation: "time_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_allocations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_allocations_end_entry_id_fkey"
            columns: ["end_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_allocations_start_entry_id_fkey"
            columns: ["start_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_allocations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "time_allocations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_allocations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "time_allocations_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          arbetsdag: string | null
          beskattningsar: number | null
          client_punch_id: string | null
          correction_kind: string | null
          corrects_entry_id: string | null
          cost_center: string | null
          created_at: string
          created_by: string | null
          distance_m: number | null
          employee_id: string
          geofence_ok: boolean | null
          id: string
          legal_entity_id: string | null
          note: string | null
          occurred_at: string
          offline_queued: boolean
          punch_accuracy_m: number | null
          punch_lat: number | null
          punch_lng: number | null
          registered_at: string
          rounded_at: string | null
          source: string
          station_id: string | null
          store_id: string | null
          synced_at: string | null
          type: string
          work_site_id: string | null
        }
        ComputedFields: never
        Insert: {
          arbetsdag?: never
          beskattningsar?: never
          client_punch_id?: string | null
          correction_kind?: string | null
          corrects_entry_id?: string | null
          cost_center?: string | null
          created_at?: string
          created_by?: string | null
          distance_m?: number | null
          employee_id: string
          geofence_ok?: boolean | null
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          occurred_at: string
          offline_queued?: boolean
          punch_accuracy_m?: number | null
          punch_lat?: number | null
          punch_lng?: number | null
          registered_at?: string
          rounded_at?: string | null
          source?: string
          station_id?: string | null
          store_id?: string | null
          synced_at?: string | null
          type: string
          work_site_id?: string | null
        }
        Update: {
          arbetsdag?: never
          beskattningsar?: never
          client_punch_id?: string | null
          correction_kind?: string | null
          corrects_entry_id?: string | null
          cost_center?: string | null
          created_at?: string
          created_by?: string | null
          distance_m?: number | null
          employee_id?: string
          geofence_ok?: boolean | null
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          occurred_at?: string
          offline_queued?: boolean
          punch_accuracy_m?: number | null
          punch_lat?: number | null
          punch_lng?: number | null
          registered_at?: string
          rounded_at?: string | null
          source?: string
          station_id?: string | null
          store_id?: string | null
          synced_at?: string | null
          type?: string
          work_site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_corrects_entry_id_fkey"
            columns: ["corrects_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "clock_stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "time_entries_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "time_entries_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_offers: {
        Row: {
          annual_return: number | null
          collateral: string | null
          company_iban: string | null
          company_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          document_url: string | null
          downside: string | null
          funded_amount: number
          gross_margin: number | null
          id: string
          interest_rate: number
          ltv: number | null
          maturity_date: string
          max_pledge: number | null
          min_pledge: number | null
          origin: string | null
          payment_reference_prefix: string | null
          primary_exit: string | null
          product_id_display: string | null
          product_image_url: string | null
          published_at: string | null
          published_by: string | null
          purchase_date: string | null
          purchase_price: number | null
          quantity: number
          repayment_type: string | null
          risk_level: string | null
          risk_note: string | null
          sales_value: number | null
          secondary_exit: string | null
          sector: string | null
          status: string
          structure: string | null
          supplier_name: string | null
          target_amount: number
          tenor_days: number | null
          title: string
          updated_at: string
          visibility: string
          volume: string | null
        }
        ComputedFields: never
        Insert: {
          annual_return?: number | null
          collateral?: string | null
          company_iban?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_url?: string | null
          downside?: string | null
          funded_amount?: number
          gross_margin?: number | null
          id?: string
          interest_rate?: number
          ltv?: number | null
          maturity_date: string
          max_pledge?: number | null
          min_pledge?: number | null
          origin?: string | null
          payment_reference_prefix?: string | null
          primary_exit?: string | null
          product_id_display?: string | null
          product_image_url?: string | null
          published_at?: string | null
          published_by?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          quantity?: number
          repayment_type?: string | null
          risk_level?: string | null
          risk_note?: string | null
          sales_value?: number | null
          secondary_exit?: string | null
          sector?: string | null
          status?: string
          structure?: string | null
          supplier_name?: string | null
          target_amount?: number
          tenor_days?: number | null
          title: string
          updated_at?: string
          visibility?: string
          volume?: string | null
        }
        Update: {
          annual_return?: number | null
          collateral?: string | null
          company_iban?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_url?: string | null
          downside?: string | null
          funded_amount?: number
          gross_margin?: number | null
          id?: string
          interest_rate?: number
          ltv?: number | null
          maturity_date?: string
          max_pledge?: number | null
          min_pledge?: number | null
          origin?: string | null
          payment_reference_prefix?: string | null
          primary_exit?: string | null
          product_id_display?: string | null
          product_image_url?: string | null
          published_at?: string | null
          published_by?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          quantity?: number
          repayment_type?: string | null
          risk_level?: string | null
          risk_note?: string | null
          sales_value?: number | null
          secondary_exit?: string | null
          sector?: string | null
          status?: string
          structure?: string | null
          supplier_name?: string | null
          target_amount?: number
          tenor_days?: number | null
          title?: string
          updated_at?: string
          visibility?: string
          volume?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_offers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_order_lines: {
        Row: {
          created_at: string
          id: string
          lot_id: string | null
          pick_deviation_reason: string | null
          product_id: string
          quantity_ordered: number
          quantity_picked: number | null
          quantity_received: number | null
          quantity_shipped: number | null
          receive_deviation_reason: string | null
          ship_deviation_reason: string | null
          sort_order: number
          transfer_order_id: string
          unit_cost: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lot_id?: string | null
          pick_deviation_reason?: string | null
          product_id: string
          quantity_ordered?: number
          quantity_picked?: number | null
          quantity_received?: number | null
          quantity_shipped?: number | null
          receive_deviation_reason?: string | null
          ship_deviation_reason?: string | null
          sort_order?: number
          transfer_order_id: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lot_id?: string | null
          pick_deviation_reason?: string | null
          product_id?: string
          quantity_ordered?: number
          quantity_picked?: number | null
          quantity_received?: number | null
          quantity_shipped?: number | null
          receive_deviation_reason?: string | null
          ship_deviation_reason?: string | null
          sort_order?: number
          transfer_order_id?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_order_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "transfer_order_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_order_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_order_lines_transfer_order_id_fkey"
            columns: ["transfer_order_id"]
            isOneToOne: false
            referencedRelation: "transfer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_orders: {
        Row: {
          approved_in_at: string | null
          approved_in_by: string | null
          approved_out_at: string | null
          approved_out_by: string | null
          catch_cert_validated: string | null
          catch_certificate_ref: string | null
          created_at: string
          created_by: string | null
          deviation_note: string | null
          export_country: string | null
          from_location_id: string
          id: string
          internal_price_per_kg: number | null
          is_intercompany: boolean
          legal_entity_id: string | null
          order_number: string | null
          picked_at: string | null
          picked_by: string | null
          picklist_printed_at: string | null
          reason: string | null
          reexport_cert: string | null
          seal_number: string | null
          source_document_id: string | null
          source_document_type: string | null
          status: Database["public"]["Enums"]["transfer_status"]
          to_legal_entity_id: string | null
          to_location_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_in_at?: string | null
          approved_in_by?: string | null
          approved_out_at?: string | null
          approved_out_by?: string | null
          catch_cert_validated?: string | null
          catch_certificate_ref?: string | null
          created_at?: string
          created_by?: string | null
          deviation_note?: string | null
          export_country?: string | null
          from_location_id: string
          id?: string
          internal_price_per_kg?: number | null
          is_intercompany?: boolean
          legal_entity_id?: string | null
          order_number?: string | null
          picked_at?: string | null
          picked_by?: string | null
          picklist_printed_at?: string | null
          reason?: string | null
          reexport_cert?: string | null
          seal_number?: string | null
          source_document_id?: string | null
          source_document_type?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
          to_legal_entity_id?: string | null
          to_location_id: string
          updated_at?: string
        }
        Update: {
          approved_in_at?: string | null
          approved_in_by?: string | null
          approved_out_at?: string | null
          approved_out_by?: string | null
          catch_cert_validated?: string | null
          catch_certificate_ref?: string | null
          created_at?: string
          created_by?: string | null
          deviation_note?: string | null
          export_country?: string | null
          from_location_id?: string
          id?: string
          internal_price_per_kg?: number | null
          is_intercompany?: boolean
          legal_entity_id?: string | null
          order_number?: string | null
          picked_at?: string | null
          picked_by?: string | null
          picklist_printed_at?: string | null
          reason?: string | null
          reexport_cert?: string | null
          seal_number?: string | null
          source_document_id?: string | null
          source_document_type?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
          to_legal_entity_id?: string | null
          to_location_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_orders_approved_in_by_fkey"
            columns: ["approved_in_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_approved_in_by_fkey"
            columns: ["approved_in_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_approved_out_by_fkey"
            columns: ["approved_out_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_approved_out_by_fkey"
            columns: ["approved_out_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "transfer_orders_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "transfer_orders_picked_by_fkey"
            columns: ["picked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_picked_by_fkey"
            columns: ["picked_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_orders_to_legal_entity_id_fkey"
            columns: ["to_legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "transfer_orders_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "transfer_orders_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      transformation_presets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          label: string
          pack_size: number | null
          source_product_id: string
          store_id: string | null
          target_product_id: string | null
          transform_kind: string
          updated_at: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          pack_size?: number | null
          source_product_id: string
          store_id?: string | null
          target_product_id?: string | null
          transform_kind?: string
          updated_at?: string
          use_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          pack_size?: number | null
          source_product_id?: string
          store_id?: string | null
          target_product_id?: string | null
          transform_kind?: string
          updated_at?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "transformation_presets_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_presets_source_product_id_fkey"
            columns: ["source_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_presets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "transformation_presets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_presets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "transformation_presets_target_product_id_fkey"
            columns: ["target_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_presets_target_product_id_fkey"
            columns: ["target_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      transformation_recipes: {
        Row: {
          active: boolean
          created_at: string
          id: string
          notes: string | null
          output_product_id: string
          raw_product_id: string
          surcharge_per_kg: number
          transform_type: string
          updated_at: string
          yield_pct: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          output_product_id: string
          raw_product_id: string
          surcharge_per_kg?: number
          transform_type?: string
          updated_at?: string
          yield_pct?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          output_product_id?: string
          raw_product_id?: string
          surcharge_per_kg?: number
          transform_type?: string
          updated_at?: string
          yield_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "transformation_recipes_output_product_id_fkey"
            columns: ["output_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_recipes_output_product_id_fkey"
            columns: ["output_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_recipes_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transformation_recipes_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_schedules: {
        Row: {
          badge_color: string
          created_at: string | null
          departure_time: string
          departure_weekday: number
          id: string
          label: string
          updated_at: string | null
          zone_key: string
        }
        ComputedFields: never
        Insert: {
          badge_color?: string
          created_at?: string | null
          departure_time?: string
          departure_weekday?: number
          id?: string
          label: string
          updated_at?: string | null
          zone_key: string
        }
        Update: {
          badge_color?: string
          created_at?: string | null
          departure_time?: string
          departure_weekday?: number
          id?: string
          label?: string
          updated_at?: string | null
          zone_key?: string
        }
        Relationships: []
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
      user_scopes: {
        Row: {
          created_at: string
          id: string
          scope_type: string
          scope_value: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          scope_type: string
          scope_value: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          scope_type?: string
          scope_value?: string
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          duration_seconds: number | null
          id: string
          last_seen_at: string
          login_at: string
          logout_at: string | null
          portal: string | null
          staff_id: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number | null
          id?: string
          last_seen_at?: string
          login_at?: string
          logout_at?: string | null
          portal?: string | null
          staff_id?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          duration_seconds?: number | null
          id?: string
          last_seen_at?: string
          login_at?: string
          logout_at?: string | null
          portal?: string | null
          staff_id?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_sessions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
        ]
      }
      user_start_page: {
        Row: {
          updated_at: string
          user_id: string
          vd_overview: boolean
        }
        ComputedFields: never
        Insert: {
          updated_at?: string
          user_id: string
          vd_overview?: boolean
        }
        Update: {
          updated_at?: string
          user_id?: string
          vd_overview?: boolean
        }
        Relationships: []
      }
      vacation_balance_adjustments: {
        Row: {
          created_at: string
          created_by: string | null
          delta_days: number
          id: string
          reason: string
          vacation_balance_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delta_days: number
          id?: string
          reason: string
          vacation_balance_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delta_days?: number
          id?: string
          reason?: string
          vacation_balance_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vacation_balance_adjustments_vacation_balance_id_fkey"
            columns: ["vacation_balance_id"]
            isOneToOne: false
            referencedRelation: "vacation_balances"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_balances: {
        Row: {
          adjusted_at: string | null
          adjusted_by: string | null
          closed_at: string | null
          created_at: string
          earned_days: number
          employee_id: string
          entitled_days: number
          expires_at: string | null
          expiry_flagged: boolean
          id: string
          manual_adjustment_days: number
          manual_adjustment_reason: string | null
          saved_days: number
          updated_at: string
          used_days: number
          vacation_year: number
        }
        ComputedFields: never
        Insert: {
          adjusted_at?: string | null
          adjusted_by?: string | null
          closed_at?: string | null
          created_at?: string
          earned_days?: number
          employee_id: string
          entitled_days?: number
          expires_at?: string | null
          expiry_flagged?: boolean
          id?: string
          manual_adjustment_days?: number
          manual_adjustment_reason?: string | null
          saved_days?: number
          updated_at?: string
          used_days?: number
          vacation_year: number
        }
        Update: {
          adjusted_at?: string | null
          adjusted_by?: string | null
          closed_at?: string | null
          created_at?: string
          earned_days?: number
          employee_id?: string
          entitled_days?: number
          expires_at?: string | null
          expiry_flagged?: boolean
          id?: string
          manual_adjustment_days?: number
          manual_adjustment_reason?: string | null
          saved_days?: number
          updated_at?: string
          used_days?: number
          vacation_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "vacation_balances_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      vat_rates: {
        Row: {
          category: string
          created_at: string
          id: string
          legal_entity_id: string | null
          note: string | null
          rate: number
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          rate: number
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          legal_entity_id?: string | null
          note?: string | null
          rate?: number
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vat_rates_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
        ]
      }
      vehicle_columns: {
        Row: {
          col_type: string
          created_at: string
          id: string
          key: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          col_type?: string
          created_at?: string
          id?: string
          key: string
          label: string
          sort_order?: number
        }
        Update: {
          col_type?: string
          created_at?: string
          id?: string
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          comment: string | null
          cooling_service: string | null
          created_at: string
          extra: NonNullable<Json>
          fault: string | null
          finance: string | null
          id: string
          last_serviced: string | null
          make: string | null
          model_year: number | null
          next_service: string | null
          odometer: string | null
          odometer_updated_at: string | null
          reg_number: string
          sort_order: number
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          cooling_service?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          fault?: string | null
          finance?: string | null
          id?: string
          last_serviced?: string | null
          make?: string | null
          model_year?: number | null
          next_service?: string | null
          odometer?: string | null
          odometer_updated_at?: string | null
          reg_number: string
          sort_order?: number
          status?: string | null
          updated_at?: string
        }
        Update: {
          comment?: string | null
          cooling_service?: string | null
          created_at?: string
          extra?: NonNullable<Json>
          fault?: string | null
          finance?: string | null
          id?: string
          last_serviced?: string | null
          make?: string | null
          model_year?: number | null
          next_service?: string | null
          odometer?: string | null
          odometer_updated_at?: string | null
          reg_number?: string
          sort_order?: number
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      voice_reports: {
        Row: {
          audio_path: string | null
          chat_id: number | null
          created_at: string
          employee_id: string | null
          error: string | null
          id: string
          lines: NonNullable<Json>
          location_id: string | null
          movement_count: number | null
          questions: NonNullable<Json>
          saved_at: string | null
          saved_by: string | null
          source: string
          status: string
          store_id: string | null
          telegram_message_id: string | null
          telegram_user_id: number | null
          transcript: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          chat_id?: number | null
          created_at?: string
          employee_id?: string | null
          error?: string | null
          id?: string
          lines?: NonNullable<Json>
          location_id?: string | null
          movement_count?: number | null
          questions?: NonNullable<Json>
          saved_at?: string | null
          saved_by?: string | null
          source: string
          status?: string
          store_id?: string | null
          telegram_message_id?: string | null
          telegram_user_id?: number | null
          transcript?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          audio_path?: string | null
          chat_id?: number | null
          created_at?: string
          employee_id?: string | null
          error?: string | null
          id?: string
          lines?: NonNullable<Json>
          location_id?: string | null
          movement_count?: number | null
          questions?: NonNullable<Json>
          saved_at?: string | null
          saved_by?: string | null
          source?: string
          status?: string
          store_id?: string | null
          telegram_message_id?: string | null
          telegram_user_id?: number | null
          transcript?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "voice_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "voice_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "voice_reports_telegram_message_id_fkey"
            columns: ["telegram_message_id"]
            isOneToOne: true
            referencedRelation: "telegram_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      wage_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          kind: string
          legal_entity_id: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: string
          legal_entity_id?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: string
          legal_entity_id?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      waste_report_lines: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          lot_id: string | null
          product_id: string
          quantity_kg: number
          unit_cost: number | null
          waste_report_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          lot_id?: string | null
          product_id: string
          quantity_kg: number
          unit_cost?: number | null
          waste_report_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          lot_id?: string | null
          product_id?: string
          quantity_kg?: number
          unit_cost?: number | null
          waste_report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_report_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "waste_report_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_report_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_report_lines_waste_report_id_fkey"
            columns: ["waste_report_id"]
            isOneToOne: false
            referencedRelation: "waste_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_reports: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          location_id: string
          reason: string
          reported_by: string | null
          transfer_order_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          location_id: string
          reason: string
          reported_by?: string | null
          transfer_order_id?: string | null
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          location_id?: string
          reason?: string
          reported_by?: string | null
          transfer_order_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "waste_reports_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_reports_transfer_order_id_fkey"
            columns: ["transfer_order_id"]
            isOneToOne: false
            referencedRelation: "transfer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_report_cost_lines: {
        Row: {
          amount: number
          id: string
          label: string
          report_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          id?: string
          label: string
          report_id: string
          sort_order?: number
        }
        Update: {
          amount?: number
          id?: string
          label?: string
          report_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_report_cost_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "weekly_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_report_inventory_lines: {
        Row: {
          id: string
          product_id: string
          quantity: number
          report_id: string
          total: number
          unit: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_id: string
          quantity?: number
          report_id: string
          total?: number
          unit?: string
          unit_price?: number
        }
        Update: {
          id?: string
          product_id?: string
          quantity?: number
          report_id?: string
          total?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_report_inventory_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_report_inventory_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_report_inventory_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "weekly_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_report_relocks: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          iso_week: number
          iso_year: number
          new_daily_reports_count: number | null
          new_staff_hours: number | null
          new_staff_shifts: number | null
          new_total_sales_sek: number | null
          prev_daily_reports_count: number | null
          prev_staff_hours: number | null
          prev_staff_shifts: number | null
          prev_total_sales_sek: number | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          iso_week: number
          iso_year: number
          new_daily_reports_count?: number | null
          new_staff_hours?: number | null
          new_staff_shifts?: number | null
          new_total_sales_sek?: number | null
          prev_daily_reports_count?: number | null
          prev_staff_hours?: number | null
          prev_staff_shifts?: number | null
          prev_total_sales_sek?: number | null
          store_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          iso_week?: number
          iso_year?: number
          new_daily_reports_count?: number | null
          new_staff_hours?: number | null
          new_staff_shifts?: number | null
          new_total_sales_sek?: number | null
          prev_daily_reports_count?: number | null
          prev_staff_hours?: number | null
          prev_staff_shifts?: number | null
          prev_total_sales_sek?: number | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_report_relocks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "weekly_report_relocks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_report_relocks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      weekly_report_sales_lines: {
        Row: {
          amount: number
          channel: string
          id: string
          last_year_amount: number | null
          quantity: number
          report_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          channel: string
          id?: string
          last_year_amount?: number | null
          quantity?: number
          report_id: string
          sort_order?: number
        }
        Update: {
          amount?: number
          channel?: string
          id?: string
          last_year_amount?: number | null
          quantity?: number
          report_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_report_sales_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "weekly_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_report_social_lines: {
        Row: {
          closing_followers: number
          follower_change: number
          id: string
          opening_followers: number
          platform: string
          posts_count: number
          report_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          closing_followers?: number
          follower_change?: number
          id?: string
          opening_followers?: number
          platform: string
          posts_count?: number
          report_id: string
          sort_order?: number
        }
        Update: {
          closing_followers?: number
          follower_change?: number
          id?: string
          opening_followers?: number
          platform?: string
          posts_count?: number
          report_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_report_social_lines_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "weekly_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_reports: {
        Row: {
          closing_inventory: number
          created_at: string
          gross_margin: number
          gross_margin_pct: number
          id: string
          inventory_change: number
          notes: string | null
          opening_inventory: number
          status: string
          store_id: string
          total_costs: number
          total_sales: number
          updated_at: string
          week_number: number
          year: number
        }
        ComputedFields: never
        Insert: {
          closing_inventory?: number
          created_at?: string
          gross_margin?: number
          gross_margin_pct?: number
          id?: string
          inventory_change?: number
          notes?: string | null
          opening_inventory?: number
          status?: string
          store_id: string
          total_costs?: number
          total_sales?: number
          updated_at?: string
          week_number: number
          year: number
        }
        Update: {
          closing_inventory?: number
          created_at?: string
          gross_margin?: number
          gross_margin_pct?: number
          id?: string
          inventory_change?: number
          notes?: string | null
          opening_inventory?: number
          status?: string
          store_id?: string
          total_costs?: number
          total_sales?: number
          updated_at?: string
          week_number?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "weekly_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      weekly_store_report_closures: {
        Row: {
          closed_by: string | null
          created_at: string
          id: string
          iso_week: number
          iso_year: number
          reason: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          closed_by?: string | null
          created_at?: string
          id?: string
          iso_week: number
          iso_year: number
          reason?: string | null
          store_id: string
        }
        Update: {
          closed_by?: string | null
          created_at?: string
          id?: string
          iso_week?: number
          iso_year?: number
          reason?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_store_report_closures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "weekly_store_report_closures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_store_report_closures_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      weekly_store_reports: {
        Row: {
          avg_sales_per_day_sek: number
          corrected: boolean
          corrected_at: string | null
          created_at: string
          currency: string | null
          daily_reports_count: number
          drift_after_lock: boolean
          drift_note: string | null
          expected_open_days: number
          id: string
          iso_week: number
          iso_year: number
          locked_at: string | null
          region: string | null
          relock_count: number
          relocked_at: string | null
          staff_hours: number
          staff_shifts: number
          status: string
          store_id: string
          total_sales_sek: number
          total_sales_sek_converted: number | null
          updated_at: string
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          avg_sales_per_day_sek?: number
          corrected?: boolean
          corrected_at?: string | null
          created_at?: string
          currency?: string | null
          daily_reports_count?: number
          drift_after_lock?: boolean
          drift_note?: string | null
          expected_open_days?: number
          id?: string
          iso_week: number
          iso_year: number
          locked_at?: string | null
          region?: string | null
          relock_count?: number
          relocked_at?: string | null
          staff_hours?: number
          staff_shifts?: number
          status?: string
          store_id: string
          total_sales_sek?: number
          total_sales_sek_converted?: number | null
          updated_at?: string
          week_end: string
          week_start: string
        }
        Update: {
          avg_sales_per_day_sek?: number
          corrected?: boolean
          corrected_at?: string | null
          created_at?: string
          currency?: string | null
          daily_reports_count?: number
          drift_after_lock?: boolean
          drift_note?: string | null
          expected_open_days?: number
          id?: string
          iso_week?: number
          iso_year?: number
          locked_at?: string | null
          region?: string | null
          relock_count?: number
          relocked_at?: string | null
          staff_hours?: number
          staff_shifts?: number
          status?: string
          store_id?: string
          total_sales_sek?: number
          total_sales_sek_converted?: number | null
          updated_at?: string
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_store_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "weekly_store_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_store_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      wholesale_prices: {
        Row: {
          basis_cost: number | null
          created_at: string
          currency: string
          id: string
          lock_mode: string
          margin_pct: number | null
          note: string | null
          price: number
          price_tier_id: string
          product_id: string
          retail_suggested: number | null
          set_by: string | null
          source_lot_id: string | null
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          basis_cost?: number | null
          created_at?: string
          currency?: string
          id?: string
          lock_mode?: string
          margin_pct?: number | null
          note?: string | null
          price: number
          price_tier_id: string
          product_id: string
          retail_suggested?: number | null
          set_by?: string | null
          source_lot_id?: string | null
          updated_at?: string
          valid_from?: string
        }
        Update: {
          basis_cost?: number | null
          created_at?: string
          currency?: string
          id?: string
          lock_mode?: string
          margin_pct?: number | null
          note?: string | null
          price?: number
          price_tier_id?: string
          product_id?: string
          retail_suggested?: number | null
          set_by?: string | null
          source_lot_id?: string | null
          updated_at?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "wholesale_prices_price_tier_id_fkey"
            columns: ["price_tier_id"]
            isOneToOne: false
            referencedRelation: "price_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "wholesale_prices_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      work_rules: {
        Row: {
          agreement_source: string | null
          created_at: string
          created_by: string | null
          id: string
          is_unverified: boolean
          legal_entity_id: string | null
          legal_source: string | null
          name: string
          note: string | null
          rule_key: string
          unit: string | null
          updated_at: string
          valid_from: string
          valid_to: string | null
          value_numeric: number | null
          value_text: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          agreement_source?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_unverified?: boolean
          legal_entity_id?: string | null
          legal_source?: string | null
          name: string
          note?: string | null
          rule_key: string
          unit?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
          value_numeric?: number | null
          value_text?: string | null
          version?: number
        }
        Update: {
          agreement_source?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_unverified?: boolean
          legal_entity_id?: string | null
          legal_source?: string | null
          name?: string
          note?: string | null
          rule_key?: string
          unit?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
          value_numeric?: number | null
          value_text?: string | null
          version?: number
        }
        Relationships: []
      }
      work_site_employees: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          work_site_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          work_site_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          work_site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_site_employees_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_site_employees_work_site_id_fkey"
            columns: ["work_site_id"]
            isOneToOne: false
            referencedRelation: "work_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      work_sites: {
        Row: {
          allow_mobile_punch: boolean
          cost_center: string | null
          created_at: string
          geofence_lat: number | null
          geofence_lng: number | null
          geofence_radius_m: number
          id: string
          is_active: boolean
          is_own_premises: boolean
          kind: Database["public"]["Enums"]["work_site_kind"]
          ledger_note: string | null
          ledger_required: Database["public"]["Enums"]["ledger_obligation"]
          legal_entity_id: string | null
          mobile_self_punch: boolean
          mobile_self_punch_mode: string
          mobile_self_punch_staff_ids: string[]
          name: string
          posting_cost_center: string
          self_punch_store_id: string | null
          sort_order: number
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_mobile_punch?: boolean
          cost_center?: string | null
          created_at?: string
          geofence_lat?: number | null
          geofence_lng?: number | null
          geofence_radius_m?: number
          id?: string
          is_active?: boolean
          is_own_premises?: boolean
          kind?: Database["public"]["Enums"]["work_site_kind"]
          ledger_note?: string | null
          ledger_required?: Database["public"]["Enums"]["ledger_obligation"]
          legal_entity_id?: string | null
          mobile_self_punch?: boolean
          mobile_self_punch_mode?: string
          mobile_self_punch_staff_ids?: string[]
          name: string
          posting_cost_center: string
          self_punch_store_id?: string | null
          sort_order?: number
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          allow_mobile_punch?: boolean
          cost_center?: string | null
          created_at?: string
          geofence_lat?: number | null
          geofence_lng?: number | null
          geofence_radius_m?: number
          id?: string
          is_active?: boolean
          is_own_premises?: boolean
          kind?: Database["public"]["Enums"]["work_site_kind"]
          ledger_note?: string | null
          ledger_required?: Database["public"]["Enums"]["ledger_obligation"]
          legal_entity_id?: string | null
          mobile_self_punch?: boolean
          mobile_self_punch_mode?: string
          mobile_self_punch_staff_ids?: string[]
          name?: string
          posting_cost_center?: string
          self_punch_store_id?: string | null
          sort_order?: number
          store_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_sites_self_punch_store_id_fkey"
            columns: ["self_punch_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "work_sites_self_punch_store_id_fkey"
            columns: ["self_punch_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_sites_self_punch_store_id_fkey"
            columns: ["self_punch_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "work_sites_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "work_sites_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_sites_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      wrong_system_punches: {
        Row: {
          created_at: string
          employee_id: string | null
          handled_at: string | null
          handled_note: string | null
          id: string
          legal_entity_id: string | null
          minutes: number
          note: string | null
          pk_staff_name: string | null
          punch_count: number
          store_id: string | null
          updated_at: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id?: string | null
          handled_at?: string | null
          handled_note?: string | null
          id?: string
          legal_entity_id?: string | null
          minutes?: number
          note?: string | null
          pk_staff_name?: string | null
          punch_count?: number
          store_id?: string | null
          updated_at?: string
          work_date: string
        }
        Update: {
          created_at?: string
          employee_id?: string | null
          handled_at?: string | null
          handled_note?: string | null
          id?: string
          legal_entity_id?: string | null
          minutes?: number
          note?: string | null
          pk_staff_name?: string | null
          punch_count?: number
          store_id?: string | null
          updated_at?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "wrong_system_punches_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wrong_system_punches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "wrong_system_punches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wrong_system_punches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      yield_actuals: {
        Row: {
          actual_pct: number
          created_at: string
          deviation_pct: number | null
          from_form: string
          id: string
          order_id: string | null
          quantity_in: number
          quantity_out: number
          species_group: string
          standard_pct: number | null
          to_form: string
        }
        ComputedFields: never
        Insert: {
          actual_pct: number
          created_at?: string
          deviation_pct?: number | null
          from_form: string
          id?: string
          order_id?: string | null
          quantity_in: number
          quantity_out: number
          species_group: string
          standard_pct?: number | null
          to_form: string
        }
        Update: {
          actual_pct?: number
          created_at?: string
          deviation_pct?: number | null
          from_form?: string
          id?: string
          order_id?: string | null
          quantity_in?: number
          quantity_out?: number
          species_group?: string
          standard_pct?: number | null
          to_form?: string
        }
        Relationships: [
          {
            foreignKeyName: "yield_actuals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      yields: {
        Row: {
          calibrated_count: number
          created_at: string
          from_form: string
          grade: string
          id: string
          is_estimate: boolean
          note: string | null
          species_group: string
          to_form: string
          updated_at: string
          yield_pct: number
        }
        ComputedFields: never
        Insert: {
          calibrated_count?: number
          created_at?: string
          from_form: string
          grade?: string
          id?: string
          is_estimate?: boolean
          note?: string | null
          species_group: string
          to_form: string
          updated_at?: string
          yield_pct: number
        }
        Update: {
          calibrated_count?: number
          created_at?: string
          from_form?: string
          grade?: string
          id?: string
          is_estimate?: boolean
          note?: string | null
          species_group?: string
          to_form?: string
          updated_at?: string
          yield_pct?: number
        }
        Relationships: []
      }
    }
    Views: {
      actor_names: {
        Row: {
          display_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          display_name?: never
          user_id?: string | null
        }
        Update: {
          display_name?: never
          user_id?: string | null
        }
        Relationships: []
      }
      effective_product_declarations: {
        Row: {
          active: boolean | null
          allergens: string[] | null
          category: string | null
          declaration_not_required: boolean | null
          effective_source: string | null
          id: string | null
          ingredients_checked_at: string | null
          ingredients_checked_by: string | null
          ingredients_source: string | null
          ingredients_text: string | null
          inherited_from: string | null
          may_contain: string[] | null
          name: string | null
          own_allergens: string[] | null
          own_ingredients_source: string | null
          own_ingredients_text: string | null
          parent_product_id: string | null
          shelf_life_days: number | null
          sku: string | null
          sub_ingredients_missing: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "products_parent_product_id_fkey"
            columns: ["parent_product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_parent_product_id_fkey"
            columns: ["parent_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      location_stock_rollup: {
        Row: {
          active: boolean | null
          location_id: string | null
          location_type: Database["public"]["Enums"]["location_type"] | null
          name: string | null
          parent_location_id: string | null
          product_count: number | null
          quantity: number | null
          stock_value: number | null
          store_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "storage_locations_parent_location_id_fkey"
            columns: ["parent_location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "storage_locations_parent_location_id_fkey"
            columns: ["parent_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      lot_remaining: {
        Row: {
          lot_id: string | null
          product_id: string | null
          remaining_kg: number | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          lot_id?: string | null
          product_id?: string | null
          remaining_kg?: never
          unit_cost?: number | null
        }
        Update: {
          lot_id?: string | null
          product_id?: string | null
          remaining_kg?: never
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_region_reports: {
        Row: {
          avg_sales_per_day_sek: number | null
          corrected: boolean | null
          daily_reports_count: number | null
          diff_kr: number | null
          diff_procent: number | null
          expected_open_days: number | null
          group_key: string | null
          group_label: string | null
          missing_stores: string[] | null
          month: number | null
          month_end: string | null
          month_start: string | null
          prev_total_sales_sek: number | null
          staff_hours: number | null
          staff_shifts: number | null
          status: string | null
          total_sales_sek: number | null
          year: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      monthly_store_reports: {
        Row: {
          active: boolean | null
          avg_sales_per_day_sek: number | null
          corrected: boolean | null
          daily_reports_count: number | null
          expected_open_days: number | null
          month: number | null
          month_end: string | null
          month_start: string | null
          region: string | null
          staff_hours: number | null
          staff_shifts: number | null
          status: string | null
          store_id: string | null
          store_name: string | null
          total_sales_sek: number | null
          year: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      pk_logged_times_effective: {
        Row: {
          allocation_source: string | null
          connection_id: string | null
          costgroup_name: string | null
          costgroup_url: string | null
          effective_store_id: string | null
          employee_id: string | null
          hours: number | null
          id: string | null
          is_admin: boolean | null
          is_canceled: boolean | null
          raw_store_id: string | null
          staff_url: string | null
          start: string | null
          stop: string | null
          work_date: string | null
          work_time_sec: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["raw_store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["raw_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_costgroups_store_id_fkey"
            columns: ["raw_store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "pk_logged_times_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "pk_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_staff_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_price_overview: {
        Row: {
          barcode: string | null
          category: string | null
          item_id: string | null
          item_pos_enabled: boolean | null
          legal_entity_id: string | null
          legal_name: string | null
          pos_enabled: boolean | null
          price: number | null
          price_list_id: string | null
          price_list_name: string | null
          product_name: string | null
          sku: string | null
          store_id: string | null
          store_name: string | null
          unit: string | null
          valid_from: string | null
          vat_rate: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "price_lists_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      retail_customer_duplicates: {
        Row: {
          customer_a: string | null
          customer_b: string | null
          email_a: string | null
          email_b: string | null
          match_reason: string | null
          name_a: string | null
          name_b: string | null
          phone_a: string | null
          phone_b: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      staff_access: {
        Row: {
          age: number | null
          allowed_company_ids: string[] | null
          allowed_region_tags: string[] | null
          allowed_store_ids: string[] | null
          allowed_tenant_ids: string[] | null
          created_at: string | null
          email: string | null
          first_name: string | null
          hourly_rate: number | null
          id: string | null
          is_platform_admin: boolean | null
          last_name: string | null
          legal_entity_id: string | null
          must_change_password: boolean | null
          phone: string | null
          portal_access: string[] | null
          preferred_lang: string | null
          primary_role: string | null
          profile_image_url: string | null
          store_id: string | null
          store_name: string | null
          user_id: string | null
          workplace: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "staff_legal_entity_id_fkey"
            columns: ["legal_entity_id"]
            isOneToOne: false
            referencedRelation: "legal_entities"
            referencedColumns: ["legal_entity_id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
        ]
      }
      task_definitions: {
        Row: {
          active: boolean | null
          assigned_staff_id: string | null
          auto_start: boolean | null
          category: string | null
          category_id: string | null
          created_at: string | null
          daypart: string | null
          estimated_minutes: number | null
          guide: Json | null
          id: string | null
          important_note: string | null
          instructions: Json | null
          link_url: string | null
          map_object_id: string | null
          recipe_id: string | null
          requires_note: boolean | null
          requires_photo: boolean | null
          requires_value: boolean | null
          section: string | null
          sort_order: number | null
          specific_time: string | null
          standard_id: string | null
          std_check_minutes: number | null
          std_do_minutes: number | null
          std_fetch_minutes: number | null
          std_prepare_minutes: number | null
          std_restore_minutes: number | null
          store_id: string | null
          task: string | null
          template_id: string | null
          time_from: string | null
          time_label: string | null
          time_to: string | null
          updated_at: string | null
          value_label: string | null
          variant_note: string | null
          variant_of: string | null
          weekdays: number[] | null
          work_type: string | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          assigned_staff_id?: string | null
          auto_start?: boolean | null
          category?: string | null
          category_id?: string | null
          created_at?: string | null
          daypart?: string | null
          estimated_minutes?: number | null
          guide?: Json | null
          id?: string | null
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          recipe_id?: string | null
          requires_note?: boolean | null
          requires_photo?: boolean | null
          requires_value?: boolean | null
          section?: string | null
          sort_order?: number | null
          specific_time?: string | null
          standard_id?: string | null
          std_check_minutes?: number | null
          std_do_minutes?: number | null
          std_fetch_minutes?: number | null
          std_prepare_minutes?: number | null
          std_restore_minutes?: number | null
          store_id?: string | null
          task?: string | null
          template_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_to?: string | null
          updated_at?: string | null
          value_label?: string | null
          variant_note?: string | null
          variant_of?: string | null
          weekdays?: number[] | null
          work_type?: string | null
          zone_id?: string | null
        }
        Update: {
          active?: boolean | null
          assigned_staff_id?: string | null
          auto_start?: boolean | null
          category?: string | null
          category_id?: string | null
          created_at?: string | null
          daypart?: string | null
          estimated_minutes?: number | null
          guide?: Json | null
          id?: string | null
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          recipe_id?: string | null
          requires_note?: boolean | null
          requires_photo?: boolean | null
          requires_value?: boolean | null
          section?: string | null
          sort_order?: number | null
          specific_time?: string | null
          standard_id?: string | null
          std_check_minutes?: number | null
          std_do_minutes?: number | null
          std_fetch_minutes?: number | null
          std_prepare_minutes?: number | null
          std_restore_minutes?: number | null
          store_id?: string | null
          task?: string | null
          template_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_to?: string | null
          updated_at?: string | null
          value_label?: string | null
          variant_note?: string | null
          variant_of?: string | null
          weekdays?: number[] | null
          work_type?: string | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_template_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "production_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "monthly_store_reports"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "v_negative_flags_review"
            referencedColumns: ["store_id"]
          },
          {
            foreignKeyName: "checklist_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_template_items_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      task_occurrences: {
        Row: {
          active_minutes: number | null
          actual_minutes: number | null
          assigned_staff_id: string | null
          category: string | null
          category_id: string | null
          completed_by_staff_id: string | null
          completion_note: string | null
          completion_value: number | null
          created_at: string | null
          day_id: string | null
          daypart: string | null
          done: boolean | null
          done_at: string | null
          estimated_minutes: number | null
          finished_at: string | null
          guide: Json | null
          id: string | null
          important_note: string | null
          instructions: Json | null
          link_url: string | null
          map_object_id: string | null
          note: string | null
          paused_minutes: number | null
          recipe_id: string | null
          requires_note: boolean | null
          requires_photo: boolean | null
          requires_value: boolean | null
          run_status: string | null
          section: string | null
          signature: string | null
          sort_order: number | null
          specific_time: string | null
          started_at: string | null
          started_by_staff_id: string | null
          task: string | null
          template_item_id: string | null
          time_from: string | null
          time_label: string | null
          time_source: string | null
          time_to: string | null
          updated_at: string | null
          value_label: string | null
          work_type: string | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          active_minutes?: number | null
          actual_minutes?: number | null
          assigned_staff_id?: string | null
          category?: string | null
          category_id?: string | null
          completed_by_staff_id?: string | null
          completion_note?: string | null
          completion_value?: number | null
          created_at?: string | null
          day_id?: string | null
          daypart?: string | null
          done?: boolean | null
          done_at?: string | null
          estimated_minutes?: number | null
          finished_at?: string | null
          guide?: Json | null
          id?: string | null
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          note?: string | null
          paused_minutes?: number | null
          recipe_id?: string | null
          requires_note?: boolean | null
          requires_photo?: boolean | null
          requires_value?: boolean | null
          run_status?: string | null
          section?: string | null
          signature?: string | null
          sort_order?: number | null
          specific_time?: string | null
          started_at?: string | null
          started_by_staff_id?: string | null
          task?: string | null
          template_item_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_source?: string | null
          time_to?: string | null
          updated_at?: string | null
          value_label?: string | null
          work_type?: string | null
          zone_id?: string | null
        }
        Update: {
          active_minutes?: number | null
          actual_minutes?: number | null
          assigned_staff_id?: string | null
          category?: string | null
          category_id?: string | null
          completed_by_staff_id?: string | null
          completion_note?: string | null
          completion_value?: number | null
          created_at?: string | null
          day_id?: string | null
          daypart?: string | null
          done?: boolean | null
          done_at?: string | null
          estimated_minutes?: number | null
          finished_at?: string | null
          guide?: Json | null
          id?: string | null
          important_note?: string | null
          instructions?: Json | null
          link_url?: string | null
          map_object_id?: string | null
          note?: string | null
          paused_minutes?: number | null
          recipe_id?: string | null
          requires_note?: boolean | null
          requires_photo?: boolean | null
          requires_value?: boolean | null
          run_status?: string | null
          section?: string | null
          signature?: string | null
          sort_order?: number | null
          specific_time?: string | null
          started_at?: string | null
          started_by_staff_id?: string | null
          task?: string | null
          template_item_id?: string | null
          time_from?: string | null
          time_label?: string | null
          time_source?: string | null
          time_to?: string | null
          updated_at?: string | null
          value_label?: string | null
          work_type?: string | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_assigned_staff_id_fkey"
            columns: ["assigned_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_completed_by_staff_id_fkey"
            columns: ["completed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_completed_by_staff_id_fkey"
            columns: ["completed_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "checklist_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_map_object_id_fkey"
            columns: ["map_object_id"]
            isOneToOne: false
            referencedRelation: "map_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "production_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "checklist_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "task_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "map_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      v_negative_flags_review: {
        Row: {
          created_at: string | null
          driver_note: string | null
          fix_at: string | null
          fix_movement_id: string | null
          fix_type: string | null
          id: string | null
          location_id: string | null
          location_name: string | null
          movement_qty: number | null
          movement_type: string | null
          product_id: string | null
          product_name: string | null
          resulting_qty: number | null
          sannolik_orsak: string | null
          sku: string | null
          store_id: string | null
          store_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_negative_flags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "location_stock_rollup"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "stock_negative_flags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_negative_flags_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      v_pk_clocked_in_now: {
        Row: {
          clocked_in_at: string | null
          clocked_out_at: string | null
          connection_id: string | null
          costgroup_name: string | null
          costgroup_url: string | null
          display_name: string | null
          estimated_cost: number | null
          is_guest: boolean | null
          ongoing_seconds: number | null
          scheduled_end: string | null
          scheduled_start: string | null
          staff_url: string | null
          status: string | null
          store_id: string | null
          store_name: string | null
          workplace_name: string | null
          workplace_url: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      weekly_region_reports: {
        Row: {
          avg_sales_per_day_sek: number | null
          daily_reports_count: number | null
          diff_kr: number | null
          diff_procent: number | null
          expected_open_days: number | null
          group_key: string | null
          group_label: string | null
          iso_week: number | null
          iso_year: number | null
          missing_stores: string[] | null
          prev_total_sales_sek: number | null
          staff_hours: number | null
          staff_shifts: number | null
          status: string | null
          total_sales_sek: number | null
          week_end: string | null
          week_start: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      wholesale_prices_current: {
        Row: {
          basis_cost: number | null
          currency: string | null
          id: string | null
          lock_mode: string | null
          margin_pct: number | null
          note: string | null
          price: number | null
          price_tier_id: string | null
          product_id: string | null
          retail_suggested: number | null
          set_by: string | null
          source_lot_id: string | null
          valid_from: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "wholesale_prices_price_tier_id_fkey"
            columns: ["price_tier_id"]
            isOneToOne: false
            referencedRelation: "price_tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "effective_product_declarations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wholesale_prices_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lot_remaining"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "wholesale_prices_source_lot_id_fkey"
            columns: ["source_lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _absence_time_hours: {
        Args: {
          _break_minutes: number
          _et: string
          _shift_end: string
          _shift_start: string
          _st: string
        }
        Returns: number
      }
      _actor_name: { Args: Record<PropertyKey, never>; Returns: string }
      _company_access_guard: {
        Args: {
          _company_ids: string[]
          _portals: string[]
          _region_tags: string[]
          _role: string
          _staff_id: string
          _store_ids: string[]
          _tenant_ids: string[]
        }
        Returns: string
      }
      _dagslage: { Args: { _day: string }; Returns: Json }
      _feed_admin_check: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _feed_new_key: { Args: { _id: string }; Returns: string }
      _pc_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      _pc_autofill: {
        Args: { p_actor: string; p_label: string }
        Returns: Json
      }
      _pc_fish_category: { Args: { c: string }; Returns: boolean }
      _pc_is_empty: {
        Args: {
          f: string
          p: Omit<
            Database["public"]["Tables"]["products"]["Row"],
            Database["public"]["Tables"]["products"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _pc_norm: { Args: { t: string }; Returns: string }
      _pc_refresh_queue: { Args: Record<PropertyKey, never>; Returns: number }
      _pc_set_field: {
        Args: {
          actor: string
          auto: boolean
          f: string
          p_id: string
          run: string
          src: string
          v: Json
        }
        Returns: boolean
      }
      _pc_set_suggestion: {
        Args: { p_id: string; p_note: string; p_source: string; p_value: Json }
        Returns: undefined
      }
      _pc_undo: { Args: { p_actor: string; p_run: string }; Returns: Json }
      _sick_day_period_add: {
        Args: { _day: string; _employee_id: string }
        Returns: Record<string, unknown>
      }
      _sick_day_period_remove: {
        Args: { _day: string; _employee_id: string }
        Returns: undefined
      }
      _sick_employee_swedish: {
        Args: { _employee_id: string }
        Returns: boolean
      }
      _sick_karens_allowed: {
        Args: { _employee_id: string; _first_day: string; _skip: string }
        Returns: boolean
      }
      _sick_karens_recompute: {
        Args: { _day: string; _employee_id: string }
        Returns: undefined
      }
      _sick_reinjury_window: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      absence_conflicts: {
        Args: { _request_id: string }
        Returns: {
          end_time: string
          shift_date: string
          shift_id: string
          start_time: string
          status: string
          store_id: string
        }[]
      }
      absence_generate_days: { Args: { _request_id: string }; Returns: number }
      absence_policy_for: {
        Args: { _legal_entity_id: string }
        Returns: {
          created_at: string
          default_vacation_days: number
          fk_report_day: number
          id: string
          karens_enabled: boolean
          karens_warning_count: number
          las_warning_days_before: number
          legal_entity_id: string | null
          max_saved_days_per_year: number
          max_saved_years: number
          notes: string | null
          reinjury_window_days: number
          sick_vacation_earning_days: number
          updated_at: string
          vab_vacation_earning: boolean
        }
        SetofOptions: {
          from: "*"
          to: "absence_policies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ack_negative_flags_fixed_by_count: {
        Args: { _dry_run?: boolean }
        Returns: Json
      }
      admin_cancel_absence: {
        Args: { _reason?: string; _request_id: string }
        Returns: Json
      }
      admin_end_sick_absence: {
        Args: { _last_day?: string; _request_id: string }
        Returns: Json
      }
      admin_register_absence: {
        Args: {
          _absence_type_id: string
          _conflict_action?: string
          _employee_id: string
          _end_date?: string
          _end_time?: string
          _extent_pct?: number
          _note?: string
          _start_date: string
          _start_time?: string
        }
        Returns: Json
      }
      admin_register_sick_day: {
        Args: {
          _day: string
          _employee_id: string
          _end_time?: string
          _note?: string
          _start_time?: string
        }
        Returns: Json
      }
      admin_schedule_absence: {
        Args: {
          _absence_end_time?: string
          _absence_start_time?: string
          _absence_type_id?: string
          _conflict_action?: string
          _employee_id: string
          _end_date?: string
          _extent_pct?: number
          _from_time?: string
          _kind: string
          _note?: string
          _shift_action?: string
          _shift_id?: string
          _start_date: string
          _to_time?: string
        }
        Returns: Json
      }
      admin_undo_sick_day: { Args: { _request_id: string }; Returns: Json }
      admin_update_absence: {
        Args: {
          _end_date: string
          _end_time?: string
          _extent_pct: number
          _note?: string
          _request_id: string
          _start_date: string
          _start_time?: string
        }
        Returns: Json
      }
      ai_trigger_fire: {
        Args: { _event: string; _id: string; _table: string }
        Returns: undefined
      }
      anonymize_retail_customer: {
        Args: { _customer_id: string; _reason?: string }
        Returns: Json
      }
      attest_day_has_absence: {
        Args: { _date: string; _employee_id: string }
        Returns: boolean
      }
      attest_weekly_reminder: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      attestation_apply_parts: { Args: { _id: string }; Returns: undefined }
      auto_close_open_time_entries: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      auto_trace_purchase_report: {
        Args: { _report_id: string }
        Returns: Json
      }
      autofeature_daily_images: {
        Args: { _count?: number; _days_back?: number }
        Returns: Json
      }
      berakna_arbetstid: {
        Args: { _employee_id: string; _from: string; _to: string }
        Returns: {
          arbetsdag: string
          break_minutes: number
          mertid_minutes: number
          missing_wage_code: boolean
          ob_minutes: Json
          ob100_minutes: number
          ob50_minutes: number
          ob70_minutes: number
          overtime_minutes: number
          regular_minutes: number
          source: Json
          total_minutes: number
        }[]
      }
      berakna_arbetstid_rad: {
        Args: {
          _attesterat: boolean
          _employee_id: string
          _from: string
          _to: string
        }
        Returns: {
          arbetsdag: string
          break_minutes: number
          mertid_minutes: number
          missing_wage_code: boolean
          ob_minutes: Json
          ob100_minutes: number
          ob50_minutes: number
          ob70_minutes: number
          overtime_minutes: number
          regular_minutes: number
          source: Json
          total_minutes: number
        }[]
      }
      beskattningsar: { Args: { _ts: string }; Returns: number }
      booking_status_day: { Args: { _day?: string }; Returns: Json }
      booking_volume_by_day: {
        Args: { _days?: number; _from?: string }
        Returns: {
          over_threshold: boolean
          product_id: string
          product_name: string
          threshold: number
          total: number
          unit: string
          wanted_date: string
        }[]
      }
      butikspris_publish: {
        Args: {
          p_actor: string
          p_daily?: boolean
          p_price_list_id: string
          p_rows: Json
        }
        Returns: Json
      }
      butikspris_publish_morgonrutin: {
        Args: { p_price_list_id: string; p_rows: Json }
        Returns: Json
      }
      butikspris_set_active: { Args: { p_active: boolean }; Returns: boolean }
      butikspris_set_tg: {
        Args: { p_category: string; p_value: number }
        Returns: string
      }
      can_attest_retro: {
        Args: { _le: string; _store: string }
        Returns: boolean
      }
      can_edit_daily_report_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_forgotten_clock_out: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_employee_folder: { Args: { _name: string }; Returns: boolean }
      can_manage_schedule: {
        Args: { _legal_entity_id: string; _store_id: string }
        Returns: boolean
      }
      can_manual_punch: {
        Args: { _legal_entity_id: string; _store_id: string }
        Returns: boolean
      }
      can_mark_test: { Args: { _user_id: string }; Returns: boolean }
      can_see_clock_store: {
        Args: { _legal_entity_id?: string; _store_id: string }
        Returns: boolean
      }
      can_see_company: { Args: { _legal_entity_id: string }; Returns: boolean }
      can_see_employee: { Args: { _employee_id: string }; Returns: boolean }
      can_see_employee_folder: { Args: { _name: string }; Returns: boolean }
      can_see_store: { Args: { _store_id: string }; Returns: boolean }
      cancel_customer_order_transfer: {
        Args: { _transfer_id: string }
        Returns: undefined
      }
      check_station_heartbeats: {
        Args: { _threshold_minutes?: number }
        Returns: Json
      }
      checkpoint_fortnox_inbox_scan: {
        Args: {
          _entity: string
          _release?: boolean
          _state: Json
          _token: string
        }
        Returns: boolean
      }
      claim_fortnox_inbox_scan: {
        Args: { _entity: string; _token: string }
        Returns: Json
      }
      clock_code_hash: { Args: { _code: string }; Returns: string }
      clock_inspector_reveal_pnr: {
        Args: {
          _employee_id: string
          _inspector_session_id: string
          _reason?: string
        }
        Returns: string
      }
      clock_ops_day: {
        Args: { _day?: string }
        Returns: {
          clock_active_from: string
          employees_punched: number
          legal_entity_id: string
          punches: number
          scheduled_shifts: number
          store_id: string
          store_name: string
          tone: string
          warnings: number
        }[]
      }
      clock_pending_approve: {
        Args: { _employee_id: string; _id: string }
        Returns: Json
      }
      clock_station_create: {
        Args: {
          _legal_entity_id?: string
          _name: string
          _profile?: Json
          _store_id: string
        }
        Returns: Json
      }
      clock_station_move: {
        Args: { _station_id: string; _store_id: string }
        Returns: Json
      }
      clock_station_revoke: {
        Args: { _station_id: string }
        Returns: undefined
      }
      clock_station_rotate_code: {
        Args: { _station_id: string }
        Returns: Json
      }
      comp_adjust: {
        Args: { _delta_minutes: number; _employee_id: string; _reason: string }
        Returns: Json
      }
      company_of_location: {
        Args: { _location_id: string; _on?: string }
        Returns: string
      }
      company_of_store: {
        Args: { _on?: string; _store_id: string }
        Returns: string
      }
      company_top_ordered_products: {
        Args: { _days?: number; _store_id: string }
        Returns: {
          order_count: number
          product_id: string
          typical_qty: number
        }[]
      }
      compute_vacation_balance: {
        Args: { _employee_id: string; _vacation_year: number }
        Returns: {
          adjusted_at: string | null
          adjusted_by: string | null
          closed_at: string | null
          created_at: string
          earned_days: number
          employee_id: string
          entitled_days: number
          expires_at: string | null
          expiry_flagged: boolean
          id: string
          manual_adjustment_days: number
          manual_adjustment_reason: string | null
          saved_days: number
          updated_at: string
          used_days: number
          vacation_year: number
        }
        SetofOptions: {
          from: "*"
          to: "vacation_balances"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_production_report: { Args: { _report_id: string }; Returns: Json }
      contract_signer_data: { Args: { _contract_id: string }; Returns: Json }
      correct_time_entries: {
        Args: { _changes: Json; _note: string }
        Returns: number
      }
      cost_read_allowed: { Args: { _store_id: string }; Returns: boolean }
      current_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number | null
          created_at: string | null
          email: string | null
          employment_type: string
          first_name: string
          hourly_rate: number | null
          id: string
          last_name: string
          legal_entity_id: string | null
          monthly_salary: number | null
          must_change_password: boolean
          phone: string | null
          preferred_lang: string
          profile_image_url: string | null
          store_id: string | null
          user_id: string | null
          workplace: string | null
        }
        SetofOptions: {
          from: "*"
          to: "staff"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dagsavslut_status: {
        Args: { _day?: string; _store_id: string }
        Returns: Json
      }
      dagslage: { Args: { _day?: string }; Returns: Json }
      dagslage_notify: {
        Args: { _day?: string; _dry_run?: boolean; _ignore_hours?: boolean }
        Returns: Json
      }
      dagsrapport_paminnelse_butikschef: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      dagsrapporter_saknas: {
        Args: { _from: string; _to: string }
        Returns: {
          day: string
          store_id: string
          store_name: string
        }[]
      }
      daily_report_fill_pos: {
        Args: { _day: string; _store_id: string }
        Returns: string
      }
      decide_absence_request: {
        Args: {
          _conflict_action?: string
          _decision: string
          _decision_note?: string
          _request_id: string
        }
        Returns: Json
      }
      decide_attestation_part: {
        Args: {
          _attestation_id: string
          _decision: string
          _note?: string
          _part: string
        }
        Returns: Json
      }
      decide_customer_order_transfer: {
        Args: { _approve: boolean; _reason: string; _transfer_id: string }
        Returns: undefined
      }
      decide_manual_stamp: {
        Args: { _audit_id: string; _comment?: string; _decision: string }
        Returns: Json
      }
      decide_payroll_retro: {
        Args: { _comment?: string; _decision: string; _id: string }
        Returns: Json
      }
      decide_sick_day: {
        Args: {
          _approve: boolean
          _day: string
          _employee_id: string
          _note?: string
        }
        Returns: Json
      }
      employee_is_self: { Args: { _employee_id: string }; Returns: boolean }
      employee_names: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          id: string
          is_active: boolean
          last_name: string
          staff_id: string
          store_ids: string[]
        }[]
      }
      employee_pnr_key: { Args: Record<PropertyKey, never>; Returns: string }
      employee_pnr_key_for_year: { Args: { _year: number }; Returns: string }
      end_sick_period: {
        Args: { _employee_id: string; _last_day?: string }
        Returns: Json
      }
      entity_series_code: {
        Args: { _legal_entity_id: string }
        Returns: string
      }
      feed_partner_create: {
        Args: { _butiksurval: string[]; _namn: string }
        Returns: Json
      }
      feed_partner_rotate_key: { Args: { _id: string }; Returns: string }
      feed_partner_update: {
        Args: { _aktiv: boolean; _butiksurval: string[]; _id: string }
        Returns: undefined
      }
      finalize_lot_price: {
        Args: {
          _final_unit_cost: number
          _invoice_date?: string
          _invoice_number?: string
          _lot_id: string
        }
        Returns: Json
      }
      flag_wrong_system_punches: {
        Args: { _from?: string; _to?: string }
        Returns: number
      }
      flow_claim_prompt: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          id: string
          prompt: string
          ran_at: string | null
          result: string | null
          risk: string
          status: string
          target: string
          title: string
          why: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "flow_prompts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      flow_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          role: string
          user_id: string
        }[]
      }
      flow_set_contributor: {
        Args: { _on: boolean; _user_id: string }
        Returns: undefined
      }
      flow_staff_candidates: {
        Args: { _search: string }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      forgotten_clock_out: {
        Args: { _in_entry_id: string; _note: string; _rows: Json }
        Returns: number
      }
      fortnox_auto_match_customers: {
        Args: { p_entity: string }
        Returns: number
      }
      fortnox_build_invoice_input: {
        Args: { p_order_id: string }
        Returns: Json
      }
      fortnox_build_shop_invoice_input: {
        Args: { p_order_id: string }
        Returns: Json
      }
      fortnox_claim_refresh: { Args: { p_entity: string }; Returns: boolean }
      fortnox_import_customer: {
        Args: {
          p_customer_number: string
          p_entity: string
          p_makrilltrade_customer_id: string
          p_payload: Json
        }
        Returns: string
      }
      fortnox_link_employee: {
        Args: {
          p_actor_id: string
          p_employee_id: string
          p_employee_number: string
          p_entity: string
        }
        Returns: string
      }
      fortnox_match_employees: {
        Args: { p_actor_id: string; p_entity: string }
        Returns: {
          action: string
          current_number: string
          employee_id: string
          employee_number: string
          employment_id: string
          fortnox_name: string
          inactive: boolean
          makrilltrade_name: string
          match_method: string
          pnr_last4: string
        }[]
      }
      fortnox_on_invoice_cancelled: {
        Args: {
          p_document_number: string
          p_entity: string
          p_order_id: string
        }
        Returns: undefined
      }
      fortnox_on_invoice_created: {
        Args: {
          p_document_number: string
          p_entity: string
          p_order_id: string
        }
        Returns: undefined
      }
      fortnox_read_tokens: {
        Args: { p_entity: string }
        Returns: {
          access_token: string
          expires_at: string
          refresh_token: string
          status: string
        }[]
      }
      fortnox_rebuild_balances: {
        Args: { p_entity: string; p_year: number }
        Returns: number
      }
      fortnox_release_refresh: {
        Args: { p_entity: string }
        Returns: undefined
      }
      fortnox_store_tokens: {
        Args: {
          p_access: string
          p_entity: string
          p_expires_at: string
          p_refresh: string
        }
        Returns: undefined
      }
      fortnox_vat_rate: {
        Args: { p_category: string; p_entity: string }
        Returns: number
      }
      fx_to_sek: { Args: { _currency: string; _on: string }; Returns: number }
      gallra_telefonsamtal: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_employee_pnr: { Args: { _employee_id: string }; Returns: string }
      get_lineage: {
        Args: { p_entity_id: string; p_entity_type: string }
        Returns: Json
      }
      guess_work_type: { Args: { _text: string }; Returns: string }
      haccp_assert_access: {
        Args: { _day: string; _history?: boolean; _store_id: string }
        Returns: undefined
      }
      haccp_can_late_register: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      haccp_can_see_history: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      haccp_ccp_limits: { Args: Record<PropertyKey, never>; Returns: Json }
      haccp_cook_from_raw: {
        Args: {
          _brine_ph: number
          _brine_temp_c: number
          _comment: string
          _cook_end: string
          _cook_start: string
          _cooked_weight: number
          _core_temp_c: number
          _location_id: string
          _raw_weight: number
          _source_lot_id: string
          _store_id: string
          _submission_id: string
          _target_product_id: string
        }
        Returns: Json
      }
      haccp_cooking_options: { Args: { _store_id: string }; Returns: Json }
      haccp_day_build: {
        Args: { _day: string; _store_id: string }
        Returns: Json
      }
      haccp_day_get: {
        Args: { _day?: string; _store_id: string }
        Returns: Json
      }
      haccp_day_history: {
        Args: { _from: string; _store_id: string; _to: string }
        Returns: Json
      }
      haccp_day_reopen: {
        Args: { _day: string; _reason: string; _store_id: string }
        Returns: Json
      }
      haccp_day_review_section: {
        Args: {
          _comment?: string
          _day: string
          _section: string
          _store_id: string
        }
        Returns: Json
      }
      haccp_day_sign: {
        Args: { _day: string; _store_id: string }
        Returns: Json
      }
      haccp_day_status: {
        Args: { _day?: string; _store_id: string }
        Returns: Json
      }
      haccp_dispatch_breach: {
        Args: { _chill: number; _frozen: number }
        Returns: boolean
      }
      haccp_dokument_lista: {
        Args: Record<PropertyKey, never>
        Returns: {
          andrad_at: string
          sokvag: string
          version: string
        }[]
      }
      haccp_flag_sections: { Args: { _snap: Json }; Returns: Json }
      haccp_instrument_create: {
        Args: { _name: string; _placement: string; _store_id: string }
        Returns: string
      }
      haccp_late_register_temps: {
        Args: {
          _basis: string
          _measured_at: string
          _measured_by: string
          _store_id: string
          _values: Json
        }
        Returns: Json
      }
      haccp_lot_flags: { Args: { _lot_id: string }; Returns: Json }
      haccp_lot_holds: { Args: { _lot_id: string }; Returns: Json }
      haccp_store_measurers: {
        Args: { _store_id: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      haccp_store_roles_set: {
        Args: {
          _deputy: string
          _ph_max: number
          _ph_min: number
          _responsible: string
          _store_id: string
        }
        Returns: undefined
      }
      haccp_store_settings_set: {
        Args: {
          _covers: string[]
          _from: string
          _required: boolean
          _store_id: string
        }
        Returns: Json
      }
      haccp_week_can_sign: { Args: { _store_id: string }; Returns: boolean }
      haccp_week_check_missing: {
        Args: { _approved_count: number; _day: string }
        Returns: boolean
      }
      haccp_week_get: {
        Args: { _store_id: string; _week_start: string }
        Returns: Json
      }
      haccp_week_sign: {
        Args: { _comment: string; _store_id: string; _week_start: string }
        Returns: Json
      }
      has_company_access: {
        Args: { _legal_entity_id: string; _user_id: string }
        Returns: boolean
      }
      has_company_scoping: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_scope: {
        Args: { _type: string; _user_id: string; _value: string }
        Returns: boolean
      }
      hr_daily_checks: { Args: Record<PropertyKey, never>; Returns: Json }
      hr_notify: {
        Args: {
          _category: string
          _dedupe_key?: string
          _employee_id: string
          _payload?: Json
          _template_key: string
        }
        Returns: number
      }
      image_feed_store_labels: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          id: string
          name: string
        }[]
      }
      import_product_declarations: { Args: { p_rows: Json }; Returns: Json }
      include_payroll_retro: { Args: { _period_id: string }; Returns: number }
      inventering_paminnelse: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      is_access_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_auction_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_company_access_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_flow_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_flow_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_hr_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_internal_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_investor: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_personnel_admin: { Args: { _user_id?: string }; Returns: boolean }
      is_personnel_reader: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_platform_admin: { Args: { _user_id: string }; Returns: boolean }
      is_retro_approver: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_store_scoped: { Args: { _user_id: string }; Returns: boolean }
      is_telegram_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      label_lot_choices: {
        Args: { _art?: string; _latin?: string; _q?: string; _store_id: string }
        Returns: {
          best_before: string
          catch_area: string
          commercial_name: string
          fishing_gear: string
          fishing_gear_code: string
          id: string
          is_test: boolean
          latin_name: string
          lot_number: string
          produced_on: string
          product_name: string
          production_method: string
          quantity_kg: number
          saldo_kg: number
          samma_art: boolean
          senast_mottagen: string
          sku: string
          supplier_name: string
        }[]
      }
      last_name_key: { Args: { v: string }; Returns: string }
      latin_norm: { Args: { v: string }; Returns: string }
      ledger_zero_empty_costs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      likviditet_veckor: {
        Args: { _entity: string; _start: string }
        Returns: {
          amount: number
          category: string
          direction: string
          note: string
          quality: string
          week_start: string
        }[]
      }
      lock_weekly_reports: { Args: { _force?: boolean }; Returns: Json }
      lookup_employee_by_pnr: {
        Args: { _pnr: string }
        Returns: {
          employee_id: string
          first_name: string
          is_active: boolean
          pnr_masked: string
        }[]
      }
      lot_haccp_block_reason: { Args: { _lot_id: string }; Returns: string }
      lot_parasite_block_reason: { Args: { _lot_id: string }; Returns: string }
      mail_intake_watch: { Args: Record<PropertyKey, never>; Returns: Json }
      manual_clock_in: {
        Args: {
          _employee_id: string
          _note: string
          _rows: Json
          _store_id: string
        }
        Returns: number
      }
      manual_clock_overlap: {
        Args: { _employee_id: string; _from: string; _to: string }
        Returns: number
      }
      manual_stamp_apply: {
        Args: { _note: string; _operation: string; _payload: Json }
        Returns: number
      }
      manual_stamp_apply_day: {
        Args: { _note: string; _payload: Json }
        Returns: number
      }
      manual_stamp_attest_day: { Args: { _audit_id: string }; Returns: Json }
      manual_stamp_day: {
        Args: { _day: string; _employee: string }
        Returns: Json
      }
      manual_stamp_day_view: {
        Args: { _day: string; _employee: string }
        Returns: Json
      }
      manual_stamp_entries: {
        Args: { _day: string; _employee: string }
        Returns: Json
      }
      manual_stamp_payroll_refresh: {
        Args: { _audit: string; _day: string; _legal_entity: string }
        Returns: Json
      }
      manual_stamp_pending_open: {
        Args: { _day: string; _employee: string }
        Returns: string
      }
      mark_image_feature_day: {
        Args: {
          _count: number
          _day: string
          _entity_id: string
          _entity_type: string
        }
        Returns: undefined
      }
      my_company_access_all: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      my_company_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_employee_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_employee_store_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      next_customer_order_number: {
        Args: { _date: string; _store_id: string }
        Returns: string
      }
      next_delivery_number: {
        Args: { _legal_entity_id?: string }
        Returns: string
      }
      next_internal_lot_number: {
        Args: { _legal_entity_id?: string }
        Returns: string
      }
      next_series_number: {
        Args: {
          _entity?: string
          _prefix?: string
          _series_key: string
          _year?: number
        }
        Returns: string
      }
      nightly_logout_run: { Args: Record<PropertyKey, never>; Returns: Json }
      nimpos_health: { Args: { _date?: string }; Returns: Json }
      normalize_email: { Args: { v: string }; Returns: string }
      normalize_phone_se: { Args: { v: string }; Returns: string }
      normalize_pnr: { Args: { _pnr: string }; Returns: string }
      notify_event: {
        Args: {
          _eid: string
          _etype: string
          _msg: string
          _page: string
          _portals: string[]
          _store: string
        }
        Returns: undefined
      }
      ny_butik_steg: {
        Args: { _p: Json; _step: string; _store_id: string }
        Returns: Json
      }
      open_clock_ins: {
        Args: Record<PropertyKey, never>
        Returns: {
          arbetsdag: string
          employee_id: string
          employee_name: string
          in_at: string
          in_entry_id: string
          legal_entity_id: string
          open_break_start: string
          shift_break_minutes: number
          shift_end: string
          shift_start: string
          store_id: string
          store_name: string
          work_site_id: string
        }[]
      }
      order_dispatch_temp_register: {
        Args: {
          _chill: number
          _frozen?: number
          _kind: string
          _order_id: string
        }
        Returns: string
      }
      order_line_batches: {
        Args: { _reference_id: string; _reference_type: string }
        Returns: {
          batches: string
          product_id: string
        }[]
      }
      payroll_basis_period: {
        Args: { _legal_entity_id: string; _period: string }
        Returns: {
          absence_days: number
          absence_hours: number
          employee_id: string
          employment_id: string
          employment_number: string
          form: string
          full_name: string
          mertid_hours: number
          ob100_hours: number
          ob50_hours: number
          ob70_hours: number
          overtime_hours: number
          pay_type: string
          period_end: string
          period_start: string
          store_name: string
          unattested_days: number
          worked_hours: number
        }[]
      }
      payroll_period_end: { Args: { _period: string }; Returns: string }
      payroll_period_source: { Args: { _period: string }; Returns: string }
      payroll_period_start: { Args: { _period: string }; Returns: string }
      pending_customer_order_transfer_summaries: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      perform_lot_transformation: {
        Args: {
          _kind: string
          _label: string
          _location_id: string
          _note: string
          _performed_at: string
          _performed_by_name: string
          _source_lot_id: string
          _source_product_id: string
          _source_quantity: number
          _source_unit_cost: number
          _store_id: string
          _target_best_before: string
          _target_packages: number
          _target_product_id: string
          _target_quantity: number
          _waste_quantity: number
          _waste_reason: string
        }
        Returns: Json
      }
      period_is_locked: {
        Args: { _date: string; _store_id: string }
        Returns: boolean
      }
      pick_lot_fefo: {
        Args: { _location_id: string; _product_id: string; _quantity: number }
        Returns: string
      }
      pk_can_read: { Args: Record<PropertyKey, never>; Returns: boolean }
      pk_can_read_salary: { Args: Record<PropertyKey, never>; Returns: boolean }
      pk_daily_labor_cost: {
        Args: { _date: string; _store_id: string }
        Returns: {
          actual_cost: number
          day: string
          fixed_cost: number
          ongoing_cost: number
          ongoing_count: number
          ongoing_sec: number
          scheduled_cost: number
          store_id: string
          variable_cost: number
          work_time_sec: number
        }[]
      }
      pk_import_decide: {
        Args: { _decision: string; _pk_logged_time_id: string }
        Returns: Json
      }
      pk_import_run: { Args: { _from?: string; _only?: string }; Returns: Json }
      pk_link_staff: {
        Args: { _employee_id: string; _pk_staff_id: string }
        Returns: Json
      }
      pk_mapped_stores: {
        Args: Record<PropertyKey, never>
        Returns: {
          store_id: string
        }[]
      }
      pk_neutralize_lone_inside: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pk_overhead_daily_cost: {
        Args: { _date: string }
        Returns: {
          actual_cost: number
          fixed_cost: number
          legal_entity_id: string
          ongoing_cost: number
          ongoing_sec: number
          scheduled_cost: number
          unit_id: string
          unit_name: string
          variable_cost: number
          work_time_sec: number
        }[]
      }
      pk_own_journal: {
        Args: { _emp: string; _from: string; _to: string }
        Returns: {
          e: string
          in_id: string
          kind: string
          s: string
          ut_id: string
        }[]
      }
      pk_reconcile_check: { Args: { _ts?: string }; Returns: Json }
      pnr_hash: { Args: { _pnr: string }; Returns: string }
      pos_apply_markdowns: { Args: Record<PropertyKey, never>; Returns: number }
      pos_create_override: {
        Args: {
          p_price: number
          p_product_id: string
          p_reason: string
          p_staff?: string
          p_store_id: string
          p_valid_to: string
        }
        Returns: string
      }
      pos_day_summary: {
        Args: { _date: string; _store_id: string }
        Returns: Json
      }
      pos_demo_training_sequence: {
        Args: { p_register_id: string }
        Returns: {
          events: number
          journal_seq: number
          session_id: string
        }[]
      }
      pos_effective_price: {
        Args: { p_at?: string; p_product_id: string; p_store_id: string }
        Returns: {
          price_inc_vat: number
          price_source: string
          source_id: string
          vat_rate: number
        }[]
      }
      pos_end_override: {
        Args: { p_override_id: string; p_staff?: string }
        Returns: string
      }
      pos_fefo_lots: {
        Args: { _location_id: string; _product_id: string }
        Returns: {
          available: number
          best_before: string
          lot_id: string
          unit_cost: number
        }[]
      }
      pos_journal_append: {
        Args: {
          p_event_type: string
          p_payload: Json
          p_receipt_id?: string
          p_register_id: string
          p_session_id?: string
          p_staff_id?: string
        }
        Returns: {
          created_at: string
          event_time: string
          event_type: string
          hash: string
          legal_entity_id: string
          origin: string
          payload: NonNullable<Json>
          prev_hash: string
          receipt_id: string | null
          register_id: string
          sequence_no: number
          session_id: string | null
          software_version: string
          staff_id: string | null
          store_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pos_journal"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pos_journal_hash: {
        Args: {
          etime: string
          etype: string
          payload: Json
          prev: string
          seq: number
        }
        Returns: string
      }
      pos_journal_verify: {
        Args: { p_register_id: string }
        Returns: {
          first_bad_seq: number
          ok: boolean
        }[]
      }
      pos_live_summary: { Args: { _date: string }; Returns: Json }
      pos_publish_prices: {
        Args: { p_items: Json; p_price_list_id: string; p_staff?: string }
        Returns: Json
      }
      pos_queue_health: { Args: Record<PropertyKey, never>; Returns: Json }
      pos_set_markdown_rule_active: {
        Args: { p_active: boolean; p_rule_id: string }
        Returns: boolean
      }
      pos_vat_rate_for: {
        Args: { p_at?: string; p_category: string; p_country: string }
        Returns: number
      }
      post_purchase_report: {
        Args: { p_location_id: string; p_lots: Json; p_report_id: string }
        Returns: string[]
      }
      post_purchase_report_internal: {
        Args: { p_location_id: string; p_lots: Json; p_report_id: string }
        Returns: string[]
      }
      preliminar_manadskostnad: {
        Args: { _month: string; _store_id: string }
        Returns: {
          ar_preliminar: boolean
          arbetsgivaravgift: number
          lonekostnad: number
          minutes: number
          month: string
          store_id: string
          total: number
        }[]
      }
      preliminar_passkostnad: {
        Args: {
          _employee_id: string
          _hypothetical_minutes?: number
          _month: string
        }
        Returns: {
          ar_preliminar: boolean
          crosses_youth_threshold: boolean
          current_employer_fee: number
          current_minutes: number
          current_pay: number
          employee_id: string
          extra_cost: number
          hypothetical_employer_fee: number
          hypothetical_minutes: number
          hypothetical_pay: number
          month: string
        }[]
      }
      preview_manual_stamp: {
        Args: { _note: string; _operation: string; _payload: Json }
        Returns: Json
      }
      preview_stock_zeroing: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance_qty: number
          diff_qty: number
          ledger_qty: number
          location_id: string
          location_name: string
          product_id: string
          product_name: string
          sku: string
          stock_value: number
        }[]
      }
      pricing_apply: {
        Args: {
          _base: number
          _rule: Omit<
            Database["public"]["Tables"]["pricing_rules"]["Row"],
            Database["public"]["Tables"]["pricing_rules"]["ComputedFields"]
          >
        }
        Returns: number
      }
      pricing_calc: {
        Args: { _product_id: string; _store_id?: string }
        Returns: Json
      }
      pricing_pick_rule: {
        Args: {
          _category: string
          _product_id: string
          _stage: string
          _store_id: string
        }
        Returns: {
          active: boolean
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          labour_per_unit: number
          method: string
          note: string | null
          product_id: string | null
          rounding: string
          scope_type: string
          stage: string
          store_id: string | null
          updated_at: string
          valid_from: string
          value: number
          vat_rate: number | null
          yield_pct: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pricing_rules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pricing_round: {
        Args: { _rounding: string; _value: number }
        Returns: number
      }
      product_completion_autofill: { Args: { p_label?: string }; Returns: Json }
      product_completion_decide: {
        Args: { p_action: string; p_ids: string[]; p_value?: Json }
        Returns: number
      }
      product_completion_undo: { Args: { p_run: string }; Returns: Json }
      product_cost_history: {
        Args: { _product_id: string }
        Returns: {
          avg_cost_30d: number
          last_cost: number
          last_cost_at: string
          lots_30d: number
          max_cost_90d: number
          min_cost_90d: number
        }[]
      }
      product_export_documentation_required: {
        Args: { _hs_code: string }
        Returns: boolean
      }
      product_traceability_required: {
        Args: { _exempt: boolean; _hs_code: string }
        Returns: boolean
      }
      purge_booking_otp: { Args: Record<PropertyKey, never>; Returns: number }
      purge_clock_retention: { Args: Record<PropertyKey, never>; Returns: Json }
      purge_clock_years: { Args: { _keep_years?: number }; Returns: Json }
      purge_sms_log_phones: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      rebuild_stock_from_movements: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recalc_product_day_price: {
        Args: { _product_id: string }
        Returns: number
      }
      receiving_link_lot: {
        Args: {
          _best_before?: string
          _location_id: string
          _order_id: string
          _product_id: string
        }
        Returns: Json
      }
      receiving_temp_late: {
        Args: { _measured: string; _recorded: string }
        Returns: boolean
      }
      reclassify_lot_product: {
        Args: { _lot_id: string; _new_product_id: string }
        Returns: Json
      }
      reclassify_lot_product_internal: {
        Args: { _lot_id: string; _new_product_id: string }
        Returns: Json
      }
      recompute_all_vacation_balances: {
        Args: { _vacation_year?: number }
        Returns: number
      }
      recompute_weekly_store_report: {
        Args: { _date: string; _store_id: string }
        Returns: undefined
      }
      refresh_customer_segments: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      refresh_weekly_corrected_flag: {
        Args: { _date: string; _store_id: string }
        Returns: undefined
      }
      register_sick_period: {
        Args: { _employee_id: string; _first_day: string; _last_day?: string }
        Returns: Json
      }
      request_customer_order_transfer: {
        Args: { _message: string; _order_id: string; _to_store_id: string }
        Returns: string
      }
      restore_temporary_product_archive: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resultat_bokfort: {
        Args: { _from: string; _to: string }
        Returns: {
          cost_center: string
          legal_entity_code: string
          month: string
          other_external: number
          raw_material: number
          revenue: number
          staff: number
        }[]
      }
      resultat_per_butik: {
        Args: { _from: string; _to: string }
        Returns: {
          budget_other: number
          budget_raw: number
          budget_rent: number
          budget_sales: number
          budget_staff: number
          fixed_cost_sek: number
          legal_entity_id: string
          month: string
          raw_ic_sek: number
          raw_purchase_sek: number
          sales_days: number
          sales_sek: number
          staff_cost_sek: number
          staff_hours: number
          staff_hours_without_rate: number
          store_id: string
          store_name: string
        }[]
      }
      run_system_checks: { Args: Record<PropertyKey, never>; Returns: Json }
      run_system_checks_now: { Args: Record<PropertyKey, never>; Returns: Json }
      run_system_checks_scheduled: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      run_time_compliance_checks: {
        Args: { _from?: string; _to?: string }
        Returns: Json
      }
      save_manual_stamp: {
        Args: {
          _note: string
          _operation: string
          _payload: Json
          _preview_token?: string
        }
        Returns: number
      }
      scheduled_not_clocked_in: {
        Args: Record<PropertyKey, never>
        Returns: {
          break_minutes: number
          date: string
          employee_id: string
          employee_name: string
          end_time: string
          shift_id: string
          start_time: string
          store_id: string
          store_name: string
        }[]
      }
      send_customer_order_to_store: {
        Args: { _order_id: string; _to_store_id: string }
        Returns: Json
      }
      service_get_employee_pnr: {
        Args: { _employee_id: string }
        Returns: string
      }
      service_set_employee_pnr: {
        Args: { _employee_id: string; _pnr: string }
        Returns: undefined
      }
      sessions_valid_from: { Args: Record<PropertyKey, never>; Returns: string }
      set_employee_pnr: {
        Args: { _employee_id: string; _pnr: string }
        Returns: undefined
      }
      set_sick_medical_cert: {
        Args: { _period_id: string; _received: boolean }
        Returns: Json
      }
      set_sick_protection: {
        Args: { _employee_id: string; _kind: string; _note?: string }
        Returns: Json
      }
      set_staff_lang: {
        Args: { _lang: string; _staff_id: string }
        Returns: undefined
      }
      set_store_membership: {
        Args: { _member: boolean; _staff_id: string; _store_id: string }
        Returns: undefined
      }
      set_test_mark: {
        Args: { _id: string; _is_test: boolean; _kind: string; _reason: string }
        Returns: undefined
      }
      set_user_access: {
        Args: {
          _company_ids: string[]
          _portals: string[]
          _region_tags: string[]
          _role: string
          _staff_id: string
          _store_ids: string[]
          _tenant_ids: string[]
        }
        Returns: undefined
      }
      set_user_scopes: {
        Args: { _portals: string[]; _staff_id: string; _store_ids: string[] }
        Returns: undefined
      }
      shift_colleagues: {
        Args: {
          _from: string
          _manager?: boolean
          _next?: boolean
          _to: string
        }
        Returns: {
          end_time: string
          is_self: boolean
          name: string
          shift_type: string
          start_time: string
          store_id: string
          store_name: string
          work_date: string
        }[]
      }
      shopify_match_key: { Args: { v: string }; Returns: string }
      sick_attest_data: { Args: { _from: string }; Returns: Json }
      sick_karens_count_12m: { Args: { _employee_id: string }; Returns: number }
      sign_store_cleaning: { Args: { _store_id: string }; Returns: Json }
      skapa_telefonnyckel: { Args: Record<PropertyKey, never>; Returns: string }
      species_key: { Args: { v: string }; Returns: string }
      staff_has_store: { Args: { _store: string }; Returns: boolean }
      staff_private_fields: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number
          employment_type: string
          hourly_rate: number
          id: string
          monthly_salary: number
          phone: string
        }[]
      }
      staff_shifts_rebuild_from_clock: {
        Args: { _day: string; _employee_id: string }
        Returns: number
      }
      staff_shifts_rebuild_from_clock_internal: {
        Args: { _day: string; _employee_id: string }
        Returns: number
      }
      staff_shifts_rebuild_range: {
        Args: { _from: string; _to: string }
        Returns: number
      }
      stock_reconciliation_check: { Args: { _source?: string }; Returns: Json }
      stock_write_allowed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      store_expected_open_days: {
        Args: { _from: string; _store_id: string; _to: string }
        Returns: number
      }
      store_replenishment_auto_send: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      store_report_allowed_products: {
        Args: { _store_id: string }
        Returns: {
          product_id: string
          source: string
        }[]
      }
      store_stock_disappearance: {
        Args: { _from: string; _store_id: string; _to: string }
        Returns: {
          disappeared_qty: number
          end_qty: number
          product_id: string
          product_name: string
          received_qty: number
          sku: string
          sold_qty: number
          start_qty: number
          unit: string
          waste_qty: number
        }[]
      }
      sumup_cashier_admin: {
        Args: { _merchant_code: string }
        Returns: undefined
      }
      sumup_cashier_backfill: {
        Args: { _merchant_code: string; _user_id: string }
        Returns: number
      }
      sumup_cashier_set: {
        Args: {
          _label: string
          _merchant_code: string
          _shared: boolean
          _staff_id: string
          _user_id: string
        }
        Returns: Json
      }
      sumup_catalog_log_panel_export: {
        Args: {
          _excluded: Json
          _file_sha256: string
          _merchant_code: string
          _rows: number
        }
        Returns: string
      }
      sumup_catalog_snapshot_replace: {
        Args: {
          _actor: string
          _details: Json
          _file_sha256: string
          _merchant_code: string
          _rows: Json
        }
        Returns: Json
      }
      sumup_catalog_snapshot_replace_panel: {
        Args: {
          _details: Json
          _file_sha256: string
          _merchant_code: string
          _rows: Json
        }
        Returns: Json
      }
      sumup_name_key: { Args: { _name: string }; Returns: string }
      sumup_original_sale: {
        Args: { _at: string; _merchant: string; _sale: Json }
        Returns: string
      }
      sumup_payment_reference: { Args: { _reference: string }; Returns: string }
      sumup_price_deviates: {
        Args: { _actual: number; _list: number }
        Returns: boolean
      }
      sumup_process_refund: {
        Args: { _merchant: string; _refund: Json }
        Returns: Json
      }
      sumup_process_sale: { Args: { _event_id: string }; Returns: Json }
      sumup_report_payments: { Args: { details: Json }; Returns: Json }
      sumup_robot_token_create: {
        Args: {
          _created_by: string
          _label: string
          _merchant_code: string
          _token_hash: string
        }
        Returns: string
      }
      sumup_robot_token_revoke: { Args: { _id: string }; Returns: boolean }
      sumup_s3_status: { Args: Record<PropertyKey, never>; Returns: Json }
      sumup_sale_financials: {
        Args: { external_means: string; s: Json }
        Returns: Json
      }
      sumup_sales_today_statistics: {
        Args: Record<PropertyKey, never>
        Returns: {
          custom_rows: number
          store_id: string
          total_rows: number
          unmatched_rows: number
        }[]
      }
      sumup_save_merchant: {
        Args: { _confirm_nimpos?: boolean; _row: Json }
        Returns: string
      }
      sumup_seller_access: { Args: Record<PropertyKey, never>; Returns: Json }
      sumup_seller_report: {
        Args: { _from: string; _merchant_code: string; _to: string }
        Returns: Json
      }
      sumup_set_catalog_category: {
        Args: { _category: string; _in_pos: boolean }
        Returns: {
          category: string
          in_pos: boolean
          note: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "sumup_catalog_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sumup_set_catalog_robot: {
        Args: { _enabled: boolean; _merchant_code: string }
        Returns: undefined
      }
      svensk_dag: { Args: { _grans?: string; _ts: string }; Returns: string }
      te_effective_leaf: { Args: { _id: string }; Returns: string }
      telefon_status: { Args: Record<PropertyKey, never>; Returns: Json }
      telegram_ai_discard: { Args: { _id: number }; Returns: undefined }
      telegram_assign: {
        Args: { _conv_key: string; _user_id: string }
        Returns: undefined
      }
      telegram_assignees: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          label: string
          user_id: string
        }[]
      }
      telegram_create_link_code: {
        Args: { _employee_id: string }
        Returns: Json
      }
      telegram_purge_old: { Args: Record<PropertyKey, never>; Returns: number }
      telegram_set_conversation: {
        Args: { _category?: string; _conv_key: string; _status?: string }
        Returns: undefined
      }
      trace_lot_to_invoices: {
        Args: { _lot_id: string }
        Returns: {
          catch_area: string
          fortnox_document_number: string
          invoice_status: string
          lot_id: string
          lot_number: string
          movement_at: string
          movement_id: string
          movement_type: string
          order_id: string
          order_number: string
          product_name: string
          purchase_date: string
          purchase_report_id: string
          supplier_lot_id: string
          supplier_name: string
          vessel_name: string
        }[]
      }
      traceability_lookup: { Args: { _query: string }; Returns: Json }
      traceability_report: { Args: Record<PropertyKey, never>; Returns: Json }
      undo_sick_period: {
        Args: { _employee_id: string; _first_day: string }
        Returns: Json
      }
      undo_store_cleaning: { Args: { _id: string }; Returns: Json }
      unit_has_sales: { Args: { _store_id: string }; Returns: boolean }
      unpost_purchase_report: { Args: { _report_id: string }; Returns: Json }
      user_company_ids: { Args: { _user_id: string }; Returns: string[] }
      user_portals: { Args: { _user_id: string }; Returns: string[] }
      user_primary_role: { Args: { _user_id: string }; Returns: string }
      user_region_tags: { Args: { _user_id: string }; Returns: string[] }
      user_store_ids: { Args: { _user_id: string }; Returns: string[] }
      user_tenant_ids: { Args: { _user_id: string }; Returns: string[] }
      vacation_adjust: {
        Args: {
          _delta_days: number
          _employee_id: string
          _reason: string
          _vacation_year: number
        }
        Returns: {
          adjusted_at: string | null
          adjusted_by: string | null
          closed_at: string | null
          created_at: string
          earned_days: number
          employee_id: string
          entitled_days: number
          expires_at: string | null
          expiry_flagged: boolean
          id: string
          manual_adjustment_days: number
          manual_adjustment_reason: string | null
          saved_days: number
          updated_at: string
          used_days: number
          vacation_year: number
        }
        SetofOptions: {
          from: "*"
          to: "vacation_balances"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vacation_year_of: { Args: { _d: string }; Returns: number }
      vacation_year_rollover: { Args: { _from_year?: number }; Returns: Json }
      voice_report_save: { Args: { _id: string }; Returns: Json }
      weekly_open_days_count: {
        Args: { _from: string; _to: string }
        Returns: {
          open_days: number
          store_id: string
        }[]
      }
      wholesale_price_for: {
        Args: { _product_id: string; _store_id: string }
        Returns: {
          currency: string
          lock_mode: string
          price: number
          price_tier_id: string
          valid_from: string
        }[]
      }
      zero_stale_day_prices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      zero_stale_day_prices_midnight: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      zero_stock_balances: {
        Args: { _reason: string; _rows: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "client"
        | "store_staff"
        | "store_manager"
        | "wholesale_staff"
        | "company_admin"
        | "region_admin"
        | "group_admin"
        | "platform_admin"
        | "multi_store_manager"
        | "owner"
        | "contributor"
        | "kommunikation"
      ledger_obligation: "ja" | "nej" | "utred"
      location_type:
        | "inkopslager"
        | "grossistlager"
        | "tillverkningslager"
        | "leveranslager"
        | "butik"
      transfer_status:
        | "skapad"
        | "plocklista_utskriven"
        | "godkand_utleverans"
        | "under_transport"
        | "delvis_levererad"
        | "godkand_inleverans"
        | "avvisad"
      work_site_kind:
        | "storkok"
        | "produktion"
        | "butik"
        | "inkop"
        | "transport"
        | "extern"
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
      app_role: [
        "admin",
        "client",
        "store_staff",
        "store_manager",
        "wholesale_staff",
        "company_admin",
        "region_admin",
        "group_admin",
        "platform_admin",
        "multi_store_manager",
        "owner",
        "contributor",
        "kommunikation",
      ],
      ledger_obligation: ["ja", "nej", "utred"],
      location_type: [
        "inkopslager",
        "grossistlager",
        "tillverkningslager",
        "leveranslager",
        "butik",
      ],
      transfer_status: [
        "skapad",
        "plocklista_utskriven",
        "godkand_utleverans",
        "under_transport",
        "delvis_levererad",
        "godkand_inleverans",
        "avvisad",
      ],
      work_site_kind: [
        "storkok",
        "produktion",
        "butik",
        "inkop",
        "transport",
        "extern",
      ],
    },
  },
} as const
