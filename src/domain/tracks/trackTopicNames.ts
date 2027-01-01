import type { TrackId } from "../learning/trackIdentity";

/**
 * Learner-facing topic names for the eight tracks whose roadmap metadata is not
 * bundled with their content (Coding Interview DSA ships its own labels).
 *
 * Titles are English source text and double as translation keys in `common.json`
 * (like DSA roadmap labels); screens translate them and fall back to English.
 * A description is present only where it says more than the name.
 *
 * Temporary home (UI-49, D6): this data belongs to the canonical track
 * configuration in CONTENT and moves there in a later content task.
 */
export type TrackTopicName = Readonly<{ title: string; description?: string }>;

type TopicNameTable = Readonly<Record<string, TrackTopicName>>;

const BACKEND_SYSTEM_DESIGN: TopicNameTable = {
  requirements_capacity_and_architecture_decomposition: { title: "Requirements and capacity", description: "Scope, quality targets, load estimates, and a first split of the system." },
  api_contracts_service_boundaries_and_request_flows: { title: "APIs and service boundaries", description: "API contracts, service ownership, and how a request moves through the system." },
  data_models_storage_selection_indexing_and_transactions: { title: "Data models and storage", description: "Choosing a data store, indexing, and transaction boundaries." },
  caching_read_scaling_search_and_content_delivery: { title: "Caching and read scaling", description: "Caches, read replicas, search indexes, and content delivery." },
  partitioning_replication_consistency_and_coordination: { title: "Partitioning and consistency", description: "Sharding, replication, consistency guarantees, and coordination." },
  messaging_streaming_jobs_workflows_and_backpressure: { title: "Messaging and async workflows", description: "Queues, streams, background jobs, and backpressure." },
  reliability_fault_isolation_resilience_and_disaster_recovery: { title: "Reliability and disaster recovery", description: "Fault isolation, resilience patterns, and recovery planning." },
  security_identity_tenancy_privacy_and_abuse_controls: { title: "Security and privacy", description: "Identity, tenant isolation, data privacy, and abuse controls." },
  performance_capacity_cost_and_architecture_tradeoffs: { title: "Performance and cost trade-offs", description: "Balancing latency, capacity, and cost in architecture decisions." },
  observability_operability_deployments_and_evolution: { title: "Observability and evolution", description: "Monitoring, operations, safe deployments, and evolving the design." },
};

const OBJECT_ORIENTED_DESIGN: TopicNameTable = {
  requirements_use_cases_domain_vocabulary_and_model_boundaries: { title: "Requirements and domain model", description: "Use cases, domain vocabulary, and what the model covers." },
  objects_responsibilities_encapsulation_and_invariants: { title: "Objects and responsibilities", description: "Encapsulation and the invariants each object protects." },
  relationships_composition_ownership_lifecycle_and_dependencies: { title: "Relationships and ownership", description: "Composition, object lifecycles, and dependencies between classes." },
  interfaces_polymorphism_substitution_and_extensibility: { title: "Interfaces and polymorphism", description: "Substitutable implementations and designing for extension." },
  object_creation_configuration_and_structural_patterns: { title: "Object creation and structure", description: "Creating and configuring objects, and structural design patterns." },
  behavior_state_commands_events_and_workflows: { title: "Behavior, state, and events", description: "State changes, commands, events, and multi-step workflows." },
  persistence_repositories_serialization_and_domain_boundaries: { title: "Persistence and repositories", description: "Repositories, serialization, and keeping storage out of the domain." },
  concurrency_thread_safety_resources_and_failure_handling: { title: "Concurrency and failure handling", description: "Thread safety, shared resources, and recovering from failures." },
  testability_refactoring_api_evolution_and_maintainability: { title: "Testability and maintainability", description: "Testing seams, refactoring, and evolving public APIs." },
};

const FRONTEND_SYSTEM_DESIGN: TopicNameTable = {
  requirements_user_journeys_constraints_and_frontend_decomposition: { title: "Requirements and decomposition", description: "User journeys, constraints, and splitting the frontend into parts." },
  component_architecture_design_systems_and_state_ownership: { title: "Components and state ownership", description: "Component architecture, design systems, and where state lives." },
  api_integration_data_fetching_client_caching_and_consistency: { title: "Data fetching and client caching", description: "API integration, client caches, and keeping data consistent." },
  browser_runtime_rendering_pipeline_and_execution_models: { title: "Browser rendering and runtime", description: "The rendering pipeline and how code runs in the browser." },
  rendering_routing_hydration_and_application_delivery: { title: "Rendering strategies and delivery", description: "Client and server rendering, routing, hydration, and shipping the app." },
  performance_responsiveness_resource_loading_and_web_vitals: { title: "Performance and Web Vitals", description: "Responsiveness, resource loading, and Core Web Vitals." },
  accessibility_internationalization_responsive_and_input_design: { title: "Accessibility and internationalization", description: "Accessible interactions, localization, responsive layouts, and input methods." },
  offline_realtime_collaboration_and_media_rich_interactions: { title: "Offline, real-time, and media", description: "Offline support, live collaboration, and media-rich interactions." },
  security_privacy_authentication_and_untrusted_content: { title: "Security and privacy", description: "Authentication, privacy, and handling untrusted content." },
  testing_observability_compatibility_deployment_and_evolution: { title: "Testing and deployment", description: "Testing, monitoring, browser compatibility, releases, and evolution." },
};

const GOOGLE_CLOUD_ACE: TopicNameTable = {
  organization_projects_policies_services_quotas_and_assets: { title: "Organizations, projects, and policies", description: "Resource hierarchy, Organization Policy, services, quotas, and Cloud Asset Inventory." },
  cloud_identity_workforce_federation_and_human_access: { title: "Cloud Identity and user access", description: "Users, groups, and Workforce Identity Federation." },
  billing_accounts_budgets_exports_costs_and_visibility: { title: "Billing and cost visibility", description: "Billing accounts, budgets, and billing export to BigQuery." },
  vpc_topology_shared_networking_and_hybrid_connectivity: { title: "VPC design and hybrid connectivity", description: "Shared VPC, Cloud NAT, Cloud VPN, and Cloud Interconnect." },
  network_security_load_balancing_and_service_tiers: { title: "Network security and load balancing", description: "Network security controls, load balancers, and Network Service Tiers." },
  compute_platform_selection_and_accelerator_fit: { title: "Choosing a compute platform", description: "Compute Engine, GKE, or Cloud Run, and when GPUs or TPUs fit." },
  compute_engine_lifecycle_instances_storage_scaling_and_access: { title: "Compute Engine", description: "Instance lifecycle, disks, scaling, Spot VMs, and access." },
  gke_clusters_workloads_autoscaling_and_operations: { title: "Google Kubernetes Engine (GKE)", description: "Clusters, workloads, autoscaling, and operations." },
  cloud_run_functions_events_and_release_operations: { title: "Cloud Run and Eventarc", description: "Cloud Run services and functions, event triggers, and releases." },
  agent_runtime_notebooks_and_developer_environments: { title: "Notebooks and developer environments", description: "Vertex AI Workbench, Cloud Workstations, and agent runtimes." },
  storage_products_classes_transfer_lifecycle_and_encryption: { title: "Cloud Storage", description: "Storage classes, data transfer, lifecycle rules, and encryption keys." },
  database_selection_queries_backup_and_fleet_operations: { title: "Choosing and operating databases", description: "Cloud SQL, AlloyDB, Spanner, Firestore, and Bigtable." },
  analytics_streaming_messaging_and_cache_services: { title: "Analytics, messaging, and caching", description: "BigQuery, Pub/Sub, Dataflow, and Memorystore." },
  infrastructure_as_code_and_ai_assisted_delivery: { title: "Infrastructure as code", description: "Terraform and AI-assisted delivery with Gemini." },
  observability_setup_metrics_alerts_agents_and_prometheus: { title: "Monitoring and alerting", description: "Metrics, alerts, the Ops Agent, and Prometheus." },
  logging_audit_exports_analytics_and_routing: { title: "Logging and audit logs", description: "Log routing, exports, and Log Analytics." },
  diagnostics_service_health_and_resource_optimization: { title: "Diagnostics and optimization", description: "Service Health, troubleshooting, and Active Assist recommendations." },
  iam_policies_roles_inheritance_and_custom_roles: { title: "IAM roles and policies", description: "Predefined and custom roles, and policy inheritance." },
  service_accounts_permissions_impersonation_and_short_lived_credentials: { title: "Service accounts", description: "Permissions, impersonation, and short-lived credentials." },
  workload_identity_federation_and_gke_workload_identity: { title: "Workload Identity Federation", description: "Workload Identity Federation, including for GKE." },
};

const AWS_SAA: TopicNameTable = {
  aws_secure_architecture_foundations: { title: "Secure architecture foundations", description: "Least privilege, guardrails, and encryption across AWS services." },
  identity_federation_and_root_access: { title: "Identity federation and root access", description: "IAM Identity Center, federated access, and protecting the root user." },
  multi_account_governance_and_resource_authorization: { title: "Multi-account governance", description: "AWS Organizations, SCPs, and resource-based authorization." },
  vpc_security_segmentation_and_private_service_access: { title: "VPC security and private access", description: "Subnets, security groups, network ACLs, and PrivateLink." },
  application_edge_threat_and_credential_security: { title: "Application and edge security", description: "CloudFront, AWS Shield, GuardDuty, Macie, and credential protection." },
  encryption_keys_certificates_and_secrets: { title: "Encryption, keys, and secrets", description: "AWS KMS, certificates, and Secrets Manager." },
  data_governance_classification_backup_and_compliance: { title: "Data governance and compliance", description: "Data classification, AWS Backup, and compliance controls." },
  api_messaging_event_and_workflow_decoupling: { title: "Decoupling with messaging and events", description: "SQS, SNS, EventBridge, API Gateway, and Step Functions." },
  microservices_containers_serverless_and_purpose_built_services: { title: "Containers and serverless", description: "Amazon ECS, Fargate, EKS, Lambda, and purpose-built services." },
  availability_fault_isolation_failover_and_quota_design: { title: "High availability and failover", description: "Fault isolation, failover design, and service quotas." },
  disaster_recovery_data_durability_automation_and_operability: { title: "Disaster recovery and durability", description: "Recovery strategies, data durability, and automated operations." },
  compute_performance_elasticity_and_workload_placement: { title: "Compute performance and scaling", description: "Elastic compute and choosing where each workload runs." },
  storage_performance_scalability_and_hybrid_access: { title: "Storage performance", description: "Amazon S3, EFS, FSx, and hybrid access to data." },
  database_performance_access_patterns_caching_and_replication: { title: "Database performance", description: "Access patterns, caching, and read replicas." },
  multi_tier_scaling_load_balancing_and_cache_patterns: { title: "Scaling multi-tier applications", description: "Load balancing, Auto Scaling, and caching patterns." },
  network_performance_topology_hybrid_connectivity_and_edge: { title: "Network performance and edge", description: "Transit Gateway, Direct Connect, Global Accelerator, and CloudFront." },
  data_ingestion_streaming_lakes_transformation_and_analytics: { title: "Data ingestion and analytics", description: "Streaming, data lakes, AWS Glue, and Amazon Athena." },
  compute_cost_optimization_purchasing_rightsizing_and_availability: { title: "Compute cost optimization", description: "Purchasing options, Spot Instances, and rightsizing." },
  storage_cost_optimization_lifecycle_migration_and_backup: { title: "Storage cost optimization", description: "Lifecycle rules, migration, and backup costs." },
  database_cost_optimization_engine_capacity_retention_and_migration: { title: "Database cost optimization", description: "Engine choice, capacity, retention, and migration." },
  network_cost_optimization_nat_connectivity_routing_and_delivery: { title: "Network cost optimization", description: "NAT, connectivity, routing, and data transfer costs." },
};

const AZURE_AZ_104: TopicNameTable = {
  entra_identity_lifecycle_and_authentication: { title: "Microsoft Entra ID users and sign-in", description: "Users, groups, licenses, external identities, and self-service password reset." },
  azure_resource_governance_rbac_policy_and_cost_control: { title: "Governance, RBAC, and Azure Policy", description: "Role assignments, policies, and cost control for Azure resources." },
  azure_storage_account_architecture_redundancy_and_data_movement: { title: "Storage accounts and redundancy", description: "Storage account design, redundancy options, and moving data." },
  azure_storage_access_blob_files_and_data_protection: { title: "Blob Storage and Azure Files", description: "Storage access and protecting blobs and file shares." },
  azure_resource_deployment_virtual_machines_and_resilience: { title: "Virtual machines and deployment", description: "Deploying resources and keeping virtual machines resilient." },
  azure_app_service_and_container_compute: { title: "App Service and containers" },
  azure_virtual_networking_addressing_peering_routing_and_dns: { title: "Virtual networks", description: "Addressing, peering, routing, and DNS." },
  azure_network_security_private_access_and_load_balancing: { title: "Network security and load balancing", description: "Network security groups, private access, and load balancers." },
  azure_monitor_backup_and_site_recovery_operations: { title: "Monitoring, backup, and recovery", description: "Azure Monitor, Azure Backup, and Azure Site Recovery." },
};

const AZURE_AI_901: TopicNameTable = {
  responsible_ai_model_foundations_and_deployment_choices: { title: "Responsible AI and model basics", description: "Responsible AI principles, model foundations, and deployment choices." },
  ai_workload_recognition_and_capability_boundaries: { title: "AI workloads and their limits", description: "Recognizing AI workload types and what each can and cannot do." },
  foundry_generative_ai_apps_agents_and_client_interaction: { title: "Generative AI apps in Foundry", description: "Apps, agents, prompts, and client interaction in Microsoft Foundry." },
  text_speech_and_conversational_ai_solutions: { title: "Text, speech, and conversational AI" },
  vision_image_generation_and_content_understanding_solutions: { title: "Vision and image generation", description: "Computer vision, image generation, and Content Understanding." },
};

// Official CCAR-P exam domain names, matching the track's progress domains.
const CLAUDE_CCAR_P: TopicNameTable = {
  solution_design_and_architecture: { title: "Solution Design & Architecture", description: "Turn business constraints into defensible Claude solution architectures." },
  model_prompt_and_context_decisions: { title: "Claude Models, Prompting & Context Engineering", description: "Choose Claude models, prompts, and context strategies for the requirement." },
  enterprise_tools_retrieval_and_integration: { title: "Integration", description: "Connect Claude safely to enterprise tools, data, and retrieval systems." },
  evaluation_diagnosis_and_optimization: { title: "Evaluation, Testing & Optimization", description: "Evaluate behavior, diagnose failures, and optimize the solution." },
  governance_safety_and_risk_controls: { title: "Governance, Safety & Risk Management", description: "Apply governance, safety controls, and risk management across the solution." },
  stakeholder_decisions_and_delivery_lifecycle: { title: "Stakeholder Communication & Lifecycle Management", description: "Align stakeholders and manage decisions across the delivery lifecycle." },
  team_workflows_and_operational_enablement: { title: "Developer Productivity & Operational Enablement", description: "Enable productive developer workflows and reliable operations." },
};

export const TRACK_TOPIC_NAMES: Readonly<Partial<Record<TrackId, TopicNameTable>>> = Object.freeze({
  "backend-system-design-interview": BACKEND_SYSTEM_DESIGN,
  "object-oriented-design-interview": OBJECT_ORIENTED_DESIGN,
  "frontend-system-design-interview": FRONTEND_SYSTEM_DESIGN,
  "google-cloud-associate-cloud-engineer": GOOGLE_CLOUD_ACE,
  "aws-certified-solutions-architect-associate": AWS_SAA,
  "microsoft-azure-administrator-associate-az-104": AZURE_AZ_104,
  "microsoft-azure-ai-fundamentals-ai-901": AZURE_AI_901,
  "claude-certified-architect-professional-certification": CLAUDE_CCAR_P,
});

export function findTrackTopicName(trackId: TrackId, nodeId: string): TrackTopicName | undefined {
  const table = TRACK_TOPIC_NAMES[trackId];
  return table && Object.hasOwn(table, nodeId) ? table[nodeId] : undefined;
}

const LOWERCASE_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "vs", "with"]);
const ACRONYMS: Readonly<Record<string, string>> = { ai: "AI", api: "API", aws: "AWS", dns: "DNS", gke: "GKE", iam: "IAM", nat: "NAT", rbac: "RBAC", vpc: "VPC" };

/**
 * Last-resort label for a node without authored metadata (for example a node
 * served by a newer content package). Sentence case, acronyms kept upper case.
 */
export function humanizeTopicId(id: string): string {
  return id.split(/[_-]+/).filter(Boolean).map((word, index) => {
    const lower = word.toLowerCase();
    const acronym = ACRONYMS[lower];
    if (acronym) return acronym;
    if (index > 0 && LOWERCASE_WORDS.has(lower)) return lower;
    return index === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
  }).join(" ");
}
