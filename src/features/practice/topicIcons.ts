import type { IconName } from "../../components/Icon";
import type { TrackId } from "../../domain/learning/trackIdentity";

/**
 * Fixed, data-only map from a roadmap topic to its icon (UI-54). The icon
 * describes the subject of the topic; premium status is shown by the badge and
 * never changes the icon. Unknown ids fall back to a neutral icon.
 */
export const TOPIC_ICON_FALLBACK: IconName = "route";

const CODING_INTERVIEW_DSA: Readonly<Record<string, IconName>> = {
  complexity_and_constraints: "clock-check",
  arrays_and_strings: "code-brackets",
  hash_map_and_set: "database",
  two_pointers: "dots-horizontal",
  sliding_window: "eye",
  prefix_sums: "progress",
  sorting_based: "layers",
  stack: "server-stack",
  binary_search: "flag-filled",
  strategy_selection_core: "flag",
  contrast_hash_map_vs_sorting: "copy",
  contrast_two_pointers_vs_sliding_window: "copy",
  contrast_sliding_window_vs_prefix_sums: "copy",
  contrast_stack_vs_monotonic_stack_intro: "copy",
  contrast_binary_search_vs_linear_scan: "copy",
  linked_list: "external-link",
  recursion_basics: "rotate-ccw",
  tree_traversal: "git-branch",
  heap_priority_queue: "zap",
  intervals: "grid",
  backtracking: "circle-slash",
  graph_traversal: "network",
  greedy_intro: "check",
  dynamic_programming_intro: "cpu",
  bit_manipulation: "settings",
  math_and_geometry: "globe",
};

const BACKEND_SYSTEM_DESIGN: Readonly<Record<string, IconName>> = {
  requirements_capacity_and_architecture_decomposition: "clipboard",
  api_contracts_service_boundaries_and_request_flows: "external-link",
  data_models_storage_selection_indexing_and_transactions: "database",
  caching_read_scaling_search_and_content_delivery: "zap",
  partitioning_replication_consistency_and_coordination: "grid",
  messaging_streaming_jobs_workflows_and_backpressure: "mail",
  reliability_fault_isolation_resilience_and_disaster_recovery: "shield-check",
  security_identity_tenancy_privacy_and_abuse_controls: "shield",
  performance_capacity_cost_and_architecture_tradeoffs: "dollar",
  observability_operability_deployments_and_evolution: "eye",
};

const OBJECT_ORIENTED_DESIGN: Readonly<Record<string, IconName>> = {
  requirements_use_cases_domain_vocabulary_and_model_boundaries: "clipboard",
  objects_responsibilities_encapsulation_and_invariants: "grid",
  relationships_composition_ownership_lifecycle_and_dependencies: "network",
  interfaces_polymorphism_substitution_and_extensibility: "layers",
  object_creation_configuration_and_structural_patterns: "settings",
  behavior_state_commands_events_and_workflows: "play",
  persistence_repositories_serialization_and_domain_boundaries: "database",
  concurrency_thread_safety_resources_and_failure_handling: "rotate-ccw",
  testability_refactoring_api_evolution_and_maintainability: "check",
};

const FRONTEND_SYSTEM_DESIGN: Readonly<Record<string, IconName>> = {
  requirements_user_journeys_constraints_and_frontend_decomposition: "clipboard",
  component_architecture_design_systems_and_state_ownership: "grid",
  api_integration_data_fetching_client_caching_and_consistency: "database",
  browser_runtime_rendering_pipeline_and_execution_models: "globe",
  rendering_routing_hydration_and_application_delivery: "device-phone",
  performance_responsiveness_resource_loading_and_web_vitals: "zap",
  accessibility_internationalization_responsive_and_input_design: "user",
  offline_realtime_collaboration_and_media_rich_interactions: "bell",
  security_privacy_authentication_and_untrusted_content: "shield",
  testing_observability_compatibility_deployment_and_evolution: "check",
};

const GOOGLE_CLOUD_ACE: Readonly<Record<string, IconName>> = {
  organization_projects_policies_services_quotas_and_assets: "layers",
  cloud_identity_workforce_federation_and_human_access: "user",
  billing_accounts_budgets_exports_costs_and_visibility: "dollar",
  vpc_topology_shared_networking_and_hybrid_connectivity: "network",
  network_security_load_balancing_and_service_tiers: "shield",
  compute_platform_selection_and_accelerator_fit: "cpu",
  compute_engine_lifecycle_instances_storage_scaling_and_access: "server-stack",
  gke_clusters_workloads_autoscaling_and_operations: "grid",
  cloud_run_functions_events_and_release_operations: "play",
  agent_runtime_notebooks_and_developer_environments: "code-brackets",
  storage_products_classes_transfer_lifecycle_and_encryption: "cloud",
  database_selection_queries_backup_and_fleet_operations: "database",
  analytics_streaming_messaging_and_cache_services: "zap",
  infrastructure_as_code_and_ai_assisted_delivery: "settings",
  observability_setup_metrics_alerts_agents_and_prometheus: "eye",
  logging_audit_exports_analytics_and_routing: "book-open",
  diagnostics_service_health_and_resource_optimization: "alert-triangle",
  iam_policies_roles_inheritance_and_custom_roles: "key",
  service_accounts_permissions_impersonation_and_short_lived_credentials: "user",
  workload_identity_federation_and_gke_workload_identity: "shield-check",
};

const AWS_SAA: Readonly<Record<string, IconName>> = {
  aws_secure_architecture_foundations: "shield",
  identity_federation_and_root_access: "key",
  multi_account_governance_and_resource_authorization: "layers",
  vpc_security_segmentation_and_private_service_access: "network",
  application_edge_threat_and_credential_security: "shield-alert",
  encryption_keys_certificates_and_secrets: "key",
  data_governance_classification_backup_and_compliance: "clipboard",
  api_messaging_event_and_workflow_decoupling: "mail",
  microservices_containers_serverless_and_purpose_built_services: "grid",
  availability_fault_isolation_failover_and_quota_design: "shield-check",
  disaster_recovery_data_durability_automation_and_operability: "rotate-ccw",
  compute_performance_elasticity_and_workload_placement: "cpu",
  storage_performance_scalability_and_hybrid_access: "cloud",
  database_performance_access_patterns_caching_and_replication: "database",
  multi_tier_scaling_load_balancing_and_cache_patterns: "server-stack",
  network_performance_topology_hybrid_connectivity_and_edge: "globe",
  data_ingestion_streaming_lakes_transformation_and_analytics: "zap",
  compute_cost_optimization_purchasing_rightsizing_and_availability: "dollar",
  storage_cost_optimization_lifecycle_migration_and_backup: "dollar",
  database_cost_optimization_engine_capacity_retention_and_migration: "dollar",
  network_cost_optimization_nat_connectivity_routing_and_delivery: "dollar",
};

const AZURE_AZ_104: Readonly<Record<string, IconName>> = {
  entra_identity_lifecycle_and_authentication: "user",
  azure_resource_governance_rbac_policy_and_cost_control: "layers",
  azure_storage_account_architecture_redundancy_and_data_movement: "cloud",
  azure_storage_access_blob_files_and_data_protection: "database",
  azure_resource_deployment_virtual_machines_and_resilience: "server-stack",
  azure_app_service_and_container_compute: "grid",
  azure_virtual_networking_addressing_peering_routing_and_dns: "network",
  azure_network_security_private_access_and_load_balancing: "shield",
  azure_monitor_backup_and_site_recovery_operations: "rotate-ccw",
};

const AZURE_AI_901: Readonly<Record<string, IconName>> = {
  responsible_ai_model_foundations_and_deployment_choices: "shield-check",
  ai_workload_recognition_and_capability_boundaries: "info-circle",
  foundry_generative_ai_apps_agents_and_client_interaction: "cpu",
  text_speech_and_conversational_ai_solutions: "book-open",
  vision_image_generation_and_content_understanding_solutions: "eye",
};

const CLAUDE_CCAR_P: Readonly<Record<string, IconName>> = {
  solution_design_and_architecture: "layers",
  model_prompt_and_context_decisions: "code-brackets",
  enterprise_tools_retrieval_and_integration: "network",
  evaluation_diagnosis_and_optimization: "check",
  governance_safety_and_risk_controls: "shield",
  stakeholder_decisions_and_delivery_lifecycle: "user",
  team_workflows_and_operational_enablement: "settings",
};

export const TOPIC_ICONS: Readonly<Record<TrackId, Readonly<Record<string, IconName>>>> = Object.freeze({
  "coding-interview-dsa-problem-solving": CODING_INTERVIEW_DSA,
  "backend-system-design-interview": BACKEND_SYSTEM_DESIGN,
  "object-oriented-design-interview": OBJECT_ORIENTED_DESIGN,
  "frontend-system-design-interview": FRONTEND_SYSTEM_DESIGN,
  "google-cloud-associate-cloud-engineer": GOOGLE_CLOUD_ACE,
  "aws-certified-solutions-architect-associate": AWS_SAA,
  "microsoft-azure-administrator-associate-az-104": AZURE_AZ_104,
  "microsoft-azure-ai-fundamentals-ai-901": AZURE_AI_901,
  "claude-certified-architect-professional-certification": CLAUDE_CCAR_P,
});

export function topicIconFor(trackId: TrackId, topicId: string): IconName {
  const table = Object.hasOwn(TOPIC_ICONS, trackId) ? TOPIC_ICONS[trackId] : undefined;
  const icon = table && Object.hasOwn(table, topicId) ? table[topicId] : undefined;
  return icon ?? TOPIC_ICON_FALLBACK;
}
