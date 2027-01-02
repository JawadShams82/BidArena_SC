
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "actions": {
                  Row: {
                    "auction_id": string,"bid_id": string | null,"created_at": string,"id": number,"lot_id": string,"type": Database["public"]['Enums']["action_type"],"undone_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_id": string,"bid_id"?: string | null,"created_at"?: string,"id"?: never,"lot_id": string,"type": Database["public"]['Enums']["action_type"],"undone_at"?: string | null
                  }
                  Update: {
                    "auction_id"?: string,"bid_id"?: string | null,"created_at"?: string,"id"?: never,"lot_id"?: string,"type"?: Database["public"]['Enums']["action_type"],"undone_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "actions_auction_id_fkey"
      columns: ["auction_id"]
isOneToOne: false
      referencedRelation: "auctions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "actions_bid_id_lot_id_fkey"
      columns: ["bid_id","lot_id"]
isOneToOne: false
      referencedRelation: "bids"
      referencedColumns: ["id","lot_id"]
    },{
      foreignKeyName: "actions_lot_id_auction_id_fkey"
      columns: ["lot_id","auction_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","auction_id"]
    }
                  ]
                },"auctions": {
                  Row: {
                    "budget": number,"higher_from": (number)[],"higher_increments": (number)[],"id": string,"increment": number,"max_squad": number,"min_base_price": number,"min_squad": number,"name": string,"sport": Database["public"]['Enums']["sport"],"status": Database["public"]['Enums']["auction_status"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "budget": number,"higher_from"?: (number)[],"higher_increments"?: (number)[],"id"?: string,"increment": number,"max_squad": number,"min_base_price": number,"min_squad": number,"name": string,"sport": Database["public"]['Enums']["sport"],"status"?: Database["public"]['Enums']["auction_status"],"version"?: number
                  }
                  Update: {
                    "budget"?: number,"higher_from"?: (number)[],"higher_increments"?: (number)[],"id"?: string,"increment"?: number,"max_squad"?: number,"min_base_price"?: number,"min_squad"?: number,"name"?: string,"sport"?: Database["public"]['Enums']["sport"],"status"?: Database["public"]['Enums']["auction_status"],"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"bids": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"lot_id": string,"team_id": string,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"lot_id": string,"team_id": string,"voided_at"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"lot_id"?: string,"team_id"?: string,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bids_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bids_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"lots": {
                  Row: {
                    "auction_id": string,"current_bid_id": string | null,"ends_at": string | null,"id": string,"player_id": string,"remaining_ms": number | null,"status": Database["public"]['Enums']["lot_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_id": string,"current_bid_id"?: string | null,"ends_at"?: string | null,"id"?: string,"player_id": string,"remaining_ms"?: number | null,"status"?: Database["public"]['Enums']["lot_status"]
                  }
                  Update: {
                    "auction_id"?: string,"current_bid_id"?: string | null,"ends_at"?: string | null,"id"?: string,"player_id"?: string,"remaining_ms"?: number | null,"status"?: Database["public"]['Enums']["lot_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "lots_auction_id_fkey"
      columns: ["auction_id"]
isOneToOne: false
      referencedRelation: "auctions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_current_bid_in_same_lot"
      columns: ["current_bid_id","id"]
isOneToOne: false
      referencedRelation: "bids"
      referencedColumns: ["id","lot_id"]
    },{
      foreignKeyName: "lots_player_id_auction_id_fkey"
      columns: ["player_id","auction_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id","auction_id"]
    }
                  ]
                },"players": {
                  Row: {
                    "auction_id": string,"base_price": number,"department": string,"id": string,"name": string,"photo_path": string | null,"player_type": string | null,"position": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_id": string,"base_price": number,"department": string,"id"?: string,"name": string,"photo_path"?: string | null,"player_type"?: string | null,"position"?: string | null
                  }
                  Update: {
                    "auction_id"?: string,"base_price"?: number,"department"?: string,"id"?: string,"name"?: string,"photo_path"?: string | null,"player_type"?: string | null,"position"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "players_auction_id_fkey"
      columns: ["auction_id"]
isOneToOne: false
      referencedRelation: "auctions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "display_name": string,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "display_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"teams": {
                  Row: {
                    "auction_id": string,"id": string,"manager_id": string | null,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_id": string,"id"?: string,"manager_id"?: string | null,"name": string
                  }
                  Update: {
                    "auction_id"?: string,"id"?: string,"manager_id"?: string | null,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_auction_id_fkey"
      columns: ["auction_id"]
isOneToOne: false
      referencedRelation: "auctions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "close_bidding":
{ Args: { "lot_id": string }; Returns: undefined
                           },
"decide_lot":
{ Args: { "action": Database["public"]['Enums']["action_type"],"lot_id": string,"result": Database["public"]['Enums']["lot_status"] }; Returns: undefined
                           },
"end_auction":
{ Args: { "auction_id": string }; Returns: undefined
                           },
"get_auction_state":
{ Args: { "auction_id": string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"last_action":
{ Args: { "auction_id": string }; Returns: {
              "auction_id": string,
"bid_id": string | null,
"created_at": string,
"id": number,
"lot_id": string,
"type": Database["public"]['Enums']["action_type"],
"undone_at": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "actions"
        isOneToOne: false
        isSetofReturn: true
      } },
"lock_auction_as_admin":
{ Args: { "auction_id": string }; Returns: {
              "budget": number,
"higher_from": (number)[],
"higher_increments": (number)[],
"id": string,
"increment": number,
"max_squad": number,
"min_base_price": number,
"min_squad": number,
"name": string,
"sport": Database["public"]['Enums']["sport"],
"status": Database["public"]['Enums']["auction_status"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "auctions"
        isOneToOne: true
        isSetofReturn: false
      } },
"mark_sold":
{ Args: { "lot_id": string }; Returns: undefined
                           },
"mark_unsold":
{ Args: { "lot_id": string }; Returns: undefined
                           },
"next_bid":
{ Args: { "lot_id": string }; Returns: number
                           },
"open_lot":
{ Args: { "auction_id": string,"player_id": string }; Returns: string
                           },
"pause_auction":
{ Args: { "auction_id": string }; Returns: undefined
                           },
"place_bid":
{ Args: { "amount": number,"lot_id": string }; Returns: undefined
                           },
"resume_auction":
{ Args: { "auction_id": string }; Returns: undefined
                           },
"setup_problems":
{ Args: { "auction_id": string }; Returns: Json
                           },
"start_auction":
{ Args: { "auction_id": string }; Returns: undefined
                           },
"team_budgets":
{ Args: { "auction_id": string }; Returns: {
              "budget_left": number,"max_bid": number,"players_owned": number,"team_id": string
            }[]
                           },
"touch_auction":
{ Args: { "auction_id": string }; Returns: {
              "budget": number,
"higher_from": (number)[],
"higher_increments": (number)[],
"id": string,
"increment": number,
"max_squad": number,
"min_base_price": number,
"min_squad": number,
"name": string,
"sport": Database["public"]['Enums']["sport"],
"status": Database["public"]['Enums']["auction_status"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "auctions"
        isOneToOne: true
        isSetofReturn: false
      } },
"undo_last_action":
{ Args: { "action_id": number,"auction_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "action_type": "open_lot"|"bid"|"close_bidding"|"mark_sold"|"mark_unsold","auction_status": "draft"|"live"|"paused"|"ended","lot_status": "open"|"sold"|"unsold"|"cancelled","sport": "football"|"cricket","user_role": "admin"|"manager"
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
  "public": {
          Enums: {
            "action_type": ["open_lot", "bid", "close_bidding", "mark_sold", "mark_unsold"],"auction_status": ["draft", "live", "paused", "ended"],"lot_status": ["open", "sold", "unsold", "cancelled"],"sport": ["football", "cricket"],"user_role": ["admin", "manager"]
          }
        }
} as const
