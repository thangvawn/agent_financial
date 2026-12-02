export type AgentStatus = 'idle' | 'waiting' | 'running' | 'completed' | 'error' | 'skipped';
export interface AgentDefinition {
  id: string; node: string; label: string; role: string; team: string; color: string;
  report_key?: string;
}
export interface AgentRuntime {
  status: AgentStatus; tool?: string; elapsed?: number; text?: string; thought?: string;
  active_tools?: Record<string,{name:string; arguments?:Record<string,unknown>}>;
  data_status?: string; report_status?: string;
}
export interface ReportQuality {
  data_status?: string; report_status?: string; legacy?: boolean; scope?: string;
  validation_issues?: string[]; observed_at_utc?: string; latest_required_completed_day?: string;
  sources?: {source:string; data_status:string; observed_at_utc?:string;
    tool_call_id?:string; arguments?:Record<string,unknown>; reason_code?:string; reason?:string}[];
  scope_violations?: {line:number; reasons:string[]; excerpt:string}[];
  withheld_report?: string; withheld_report_truncated?: boolean;
}
export type AgentView = AgentDefinition & AgentRuntime;
export interface OfficeEvent {
  seq: number; time: string; type: string; agent_id?: string | null;
  title?: string; text?: string; tool?: string; report_key?: string; rating?: string;
  status?: string; [key: string]: unknown;
  tool_call_id?: string; arguments?: Record<string,unknown>; data_status?: string;
  execution_status?: string; truncated?: boolean; quality?: ReportQuality;
}
export interface SessionSummary {
  id: string; ticker: string; date: string; status: string; created_at: string;
  mode: 'live' | 'archive' | 'demo'; final_rating?: string; event_count?: number;
}
export interface Session extends SessionSummary {
  agents: Record<string, AgentRuntime>; events: OfficeEvent[]; reports: Record<string,string>;
  settings?: Record<string,unknown>; error?: string;
  report_owners?: Record<string,string|null>; report_quality?: Record<string,ReportQuality>; legacy_quality?: boolean;
}
export interface RunRequest {
  ticker: string; date: string; analysts: string[]; provider: string;
  quick_model: string; deep_model: string; depth: number; language: string;
}
export interface Bootstrap {
  agents: AgentDefinition[]; defaults: RunRequest;
  providers: string[]; active_session_id: string | null; mode: 'live' | 'demo';
  provider_labels?: Record<string, string>;
  provider_configured?: Record<string, boolean>;
}
