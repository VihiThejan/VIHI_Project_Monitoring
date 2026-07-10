import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type AppStatus = 'up' | 'degraded' | 'down' | 'unknown';

// ---------- Application (a hosted app / website / API we monitor) ----------

export interface IEndpoint {
  _id?: Types.ObjectId;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'HEAD';
  expectedStatus?: number;
  lastStatus?: AppStatus;
  lastResponseTimeMs?: number;
  lastHttpStatus?: number;
  lastCheckedAt?: Date;
  lastError?: string;
}

export interface IApplication extends Document {
  name: string;
  url: string;
  type: 'website' | 'api' | 'webapp' | 'service';
  environment: 'production' | 'staging' | 'development';
  description?: string;
  client?: string;
  tags: string[];
  enabled: boolean;
  expectedStatus?: number;
  degradedThresholdMs: number;
  timeoutMs: number;
  endpoints: IEndpoint[];
  currentStatus: AppStatus;
  lastCheckedAt?: Date;
  lastResponseTimeMs?: number;
  lastHttpStatus?: number;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EndpointSchema = new Schema<IEndpoint>({
  name: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  method: { type: String, enum: ['GET', 'POST', 'HEAD'], default: 'GET' },
  expectedStatus: { type: Number },
  lastStatus: { type: String, enum: ['up', 'degraded', 'down', 'unknown'], default: 'unknown' },
  lastResponseTimeMs: { type: Number },
  lastHttpStatus: { type: Number },
  lastCheckedAt: { type: Date },
  lastError: { type: String },
});

const ApplicationSchema = new Schema<IApplication>(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    type: { type: String, enum: ['website', 'api', 'webapp', 'service'], default: 'webapp' },
    environment: { type: String, enum: ['production', 'staging', 'development'], default: 'production' },
    description: { type: String, trim: true },
    client: { type: String, trim: true },
    tags: { type: [String], default: [] },
    enabled: { type: Boolean, default: true },
    expectedStatus: { type: Number },
    degradedThresholdMs: { type: Number, default: 3000 },
    timeoutMs: { type: Number, default: 10000 },
    endpoints: { type: [EndpointSchema], default: [] },
    currentStatus: { type: String, enum: ['up', 'degraded', 'down', 'unknown'], default: 'unknown' },
    lastCheckedAt: { type: Date },
    lastResponseTimeMs: { type: Number },
    lastHttpStatus: { type: Number },
    lastError: { type: String },
  },
  { timestamps: true }
);

// ---------- StatusCheck (one health-check result, kept 30 days) ----------

export interface IStatusCheck extends Document {
  application: Types.ObjectId;
  endpointId?: Types.ObjectId;
  status: AppStatus;
  httpStatus?: number;
  responseTimeMs?: number;
  error?: string;
  checkedAt: Date;
}

const StatusCheckSchema = new Schema<IStatusCheck>({
  application: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
  endpointId: { type: Schema.Types.ObjectId },
  status: { type: String, enum: ['up', 'degraded', 'down', 'unknown'], required: true },
  httpStatus: { type: Number },
  responseTimeMs: { type: Number },
  error: { type: String },
  checkedAt: { type: Date, default: Date.now, index: true },
});
// Auto-purge raw check history after 30 days
StatusCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

// ---------- Incident (opened when an app goes down, resolved on recovery) ----------

export interface IIncident extends Document {
  application: Types.ObjectId;
  status: 'open' | 'resolved';
  cause?: string;
  startedAt: Date;
  resolvedAt?: Date;
  durationMs?: number;
}

const IncidentSchema = new Schema<IIncident>({
  application: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
  cause: { type: String },
  startedAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date },
  durationMs: { type: Number },
});

// ---------- Project (managed engagement, staffed from the HRM system) ----------

export interface IProjectMember {
  employeeId: string; // Employee _id in the VIHI HRM backend
  name: string;
  email?: string;
  position?: string;
  projectRole?: string; // role on this project (e.g. Lead, Developer, QA)
}

export interface IProject extends Document {
  name: string;
  description?: string;
  client?: string;
  status: 'planning' | 'active' | 'on-hold' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'critical';
  progress: number; // 0-100
  startDate?: Date;
  deadline?: Date;
  members: IProjectMember[];
  applications: Types.ObjectId[]; // monitored applications delivered by this project
  createdAt: Date;
  updatedAt: Date;
}

const ProjectMemberSchema = new Schema<IProjectMember>(
  {
    employeeId: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String },
    position: { type: String },
    projectRole: { type: String },
  },
  { _id: false }
);

const ProjectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    client: { type: String, trim: true },
    status: {
      type: String,
      enum: ['planning', 'active', 'on-hold', 'completed', 'cancelled'],
      default: 'planning',
    },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    startDate: { type: Date },
    deadline: { type: Date },
    members: { type: [ProjectMemberSchema], default: [] },
    applications: [{ type: Schema.Types.ObjectId, ref: 'Application' }],
  },
  { timestamps: true }
);

function getModel<T extends Document>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

export const Application = getModel<IApplication>('Application', ApplicationSchema);
export const StatusCheck = getModel<IStatusCheck>('StatusCheck', StatusCheckSchema);
export const Incident = getModel<IIncident>('Incident', IncidentSchema);
export const Project = getModel<IProject>('Project', ProjectSchema);
