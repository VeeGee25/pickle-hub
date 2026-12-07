
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"id": number,"reason": string | null,"target_id": string | null,"target_table": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"target_id"?: string | null,"target_table": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"target_id"?: string | null,"target_table"?: string
                  }
                  Relationships: [
                    
                  ]
                },"brands": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"icon": string,"id": string,"is_active": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"category_attributes": {
                  Row: {
                    "category_id": string,"created_at": string,"id": string,"is_filterable": boolean,"is_required": boolean,"key": string,"label": string,"max_value": number | null,"min_value": number | null,"options": Json | null,"sort_order": number,"type": Database["public"]['Enums']["attribute_type"],"unit": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"id"?: string,"is_filterable"?: boolean,"is_required"?: boolean,"key": string,"label": string,"max_value"?: number | null,"min_value"?: number | null,"options"?: Json | null,"sort_order"?: number,"type": Database["public"]['Enums']["attribute_type"],"unit"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"id"?: string,"is_filterable"?: boolean,"is_required"?: boolean,"key"?: string,"label"?: string,"max_value"?: number | null,"min_value"?: number | null,"options"?: Json | null,"sort_order"?: number,"type"?: Database["public"]['Enums']["attribute_type"],"unit"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "category_attributes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_images": {
                  Row: {
                    "created_at": string,"height": number | null,"id": string,"listing_id": string,"position": number,"storage_path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"listing_id": string,"position": number,"storage_path": string,"width"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"listing_id"?: string,"position"?: number,"storage_path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "attributes": NonNullable<Json>,"brand_id": string | null,"brand_other": string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"created_at": string,"delivery_options": (string)[],"description": string,"id": string,"is_featured": boolean,"is_negotiable": boolean,"location_id": string,"model": string | null,"price_php": number,"published_at": string | null,"removed_reason": string | null,"search_tsv": unknown,"seller_id": string,"status": Database["public"]['Enums']["listing_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attributes"?: NonNullable<Json>,"brand_id"?: string | null,"brand_other"?: string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"created_at"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_featured"?: boolean,"is_negotiable"?: boolean,"location_id": string,"model"?: string | null,"price_php": number,"published_at"?: string | null,"removed_reason"?: string | null,"search_tsv"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "attributes"?: NonNullable<Json>,"brand_id"?: string | null,"brand_other"?: string | null,"category_id"?: string,"condition"?: Database["public"]['Enums']["listing_condition"],"created_at"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_featured"?: boolean,"is_negotiable"?: boolean,"location_id"?: string,"model"?: string | null,"price_php"?: number,"published_at"?: string | null,"removed_reason"?: string | null,"search_tsv"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["location_kind"],"name": string,"province": string | null,"psgc_code": string,"region": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["location_kind"],"name": string,"province"?: string | null,"psgc_code": string,"region": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["location_kind"],"name"?: string,"province"?: string | null,"psgc_code"?: string,"region"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "marketing": boolean,"messages": boolean,"offers": boolean,"reviews": boolean,"transactions": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "marketing"?: boolean,"messages"?: boolean,"offers"?: boolean,"reviews"?: boolean,"transactions"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "marketing"?: boolean,"messages"?: boolean,"offers"?: boolean,"reviews"?: boolean,"transactions"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string | null,"created_at": string,"display_name": string | null,"id": string,"location_id": string | null,"rating_avg": number,"rating_count": number,"status": Database["public"]['Enums']["account_status"],"updated_at": string,"username": string | null,"username_changed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"location_id"?: string | null,"rating_avg"?: number,"rating_count"?: number,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"username"?: string | null,"username_changed_at"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"location_id"?: string | null,"rating_avg"?: number,"rating_count"?: number,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"username"?: string | null,"username_changed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "listing_cards": {
                  Row: {
                    "brand_id": string | null,"category_id": string,"condition": Database["public"]['Enums']["listing_condition"],"cover_path": string | null,"created_at": string,"id": string,"is_featured": boolean,"is_negotiable": boolean,"location_id": string,"location_name": string,"location_province": string | null,"price_php": number,"published_at": string | null,"seller_id": string,"status": Database["public"]['Enums']["listing_status"],"title": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "listings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "escape_like":
{ Args: { "_value": string }; Returns: string
                           },
"has_role":
{ Args: { "_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_moderator":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_username_available":
{ Args: { "_username": string }; Returns: boolean
                           },
"publish_listing":
{ Args: { "_listing_id": string }; Returns: undefined
                           },
"recommended_listings":
{ Args: { "_limit"?: number }; Returns: {
              "brand_id": string | null,
"category_id": string,
"condition": Database["public"]['Enums']["listing_condition"],
"cover_path": string | null,
"created_at": string,
"id": string,
"is_featured": boolean,
"is_negotiable": boolean,
"location_id": string,
"location_name": string,
"location_province": string | null,
"price_php": number,
"published_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["listing_status"],
"title": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "listing_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_listings":
{ Args: { "_attributes"?: Json,"_brand_ids"?: (string)[],"_category_id"?: string,"_conditions"?: (Database["public"]['Enums']["listing_condition"])[],"_limit"?: number,"_location_id"?: string,"_max_price"?: number,"_min_price"?: number,"_offset"?: number,"_province"?: string,"_query"?: string,"_sort"?: string }; Returns: {
              "brand_id": string | null,
"category_id": string,
"condition": Database["public"]['Enums']["listing_condition"],
"cover_path": string | null,
"created_at": string,
"id": string,
"is_featured": boolean,
"is_negotiable": boolean,
"location_id": string,
"location_name": string,
"location_province": string | null,
"price_php": number,
"published_at": string | null,
"seller_id": string,
"status": Database["public"]['Enums']["listing_status"],
"title": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "listing_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_suggestions":
{ Args: { "_query": string }; Returns: {
              "kind": string,"label": string,"ref_id": string
            }[]
                           },
"set_listing_status":
{ Args: { "_listing_id": string,"_status": Database["public"]['Enums']["listing_status"] }; Returns: undefined
                           },
"sync_listing_images":
{ Args: { "_images": Json,"_listing_id": string }; Returns: (string)[]
                           },
"write_audit_log":
{ Args: { "_action": string,"_after"?: Json,"_before"?: Json,"_reason"?: string,"_target_id": string,"_target_table": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"suspended"|"deleted","app_role": "admin"|"moderator","attribute_type": "text"|"number"|"select"|"boolean","listing_condition": "brand_new"|"like_new"|"good"|"fair"|"heavily_used","listing_status": "draft"|"active"|"reserved"|"sold"|"archived"|"removed","location_kind": "city"|"municipality"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["active", "suspended", "deleted"],"app_role": ["admin", "moderator"],"attribute_type": ["text", "number", "select", "boolean"],"listing_condition": ["brand_new", "like_new", "good", "fair", "heavily_used"],"listing_status": ["draft", "active", "reserved", "sold", "archived", "removed"],"location_kind": ["city", "municipality"]
          }
        }
} as const
