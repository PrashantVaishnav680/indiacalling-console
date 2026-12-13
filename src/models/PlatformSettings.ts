import mongoose, { Document, Schema, Model } from "mongoose";

export interface ICuratedVoiceSetting {
  id: string;
  voiceId: string;
  name: string;
  provider: "elevenlabs" | "sarvam" | "cartesia" | "polly" | "deepgram";
  model: string;
  gender: "Female" | "Male";
  accent: string;
  languages: string[];
  description: string;
  enabled: boolean;
}

export interface IPlatformSettingsDoc extends Document {
  key: string;
  defaultRatePerMinuteInr: number;
  businessProRateInr: number;
  enterpriseRateInr: number;
  gstPercent: number;
  upiId: string;
  supportEmail: string;
  defaultWelcomeBalanceInr: number;
  zeroPiiEnforced: boolean;
  maintenanceMode: boolean;
  curatedVoices?: ICuratedVoiceSetting[];
  updatedBy?: string;
  updatedAt: Date;
}

const CuratedVoiceSchema = new Schema<ICuratedVoiceSetting>(
  {
    id: { type: String, required: true },
    voiceId: { type: String, required: true },
    name: { type: String, required: true },
    provider: {
      type: String,
      enum: ["elevenlabs", "sarvam", "cartesia", "polly", "deepgram"],
      default: "elevenlabs",
    },
    model: { type: String, default: "eleven_turbo_v2_5" },
    gender: { type: String, enum: ["Female", "Male"], default: "Female" },
    accent: { type: String, default: "Indian English & Hindi" },
    languages: { type: [String], default: ["English + Hindi"] },
    description: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const PlatformSettingsSchema = new Schema<IPlatformSettingsDoc>(
  {
    key: { type: String, default: "global_platform_settings", unique: true },
    defaultRatePerMinuteInr: { type: Number, default: 6 },
    businessProRateInr: { type: Number, default: 5.4 },
    enterpriseRateInr: { type: Number, default: 4.8 },
    gstPercent: { type: Number, default: 18 },
    upiId: { type: String, default: "payments@indiacalling" },
    supportEmail: { type: String, default: "support@indiacalling.ai" },
    defaultWelcomeBalanceInr: { type: Number, default: 1000 },
    zeroPiiEnforced: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    curatedVoices: { type: [CuratedVoiceSchema], default: undefined },
    updatedBy: { type: String },
  },
  { timestamps: true }
);

const PlatformSettings: Model<IPlatformSettingsDoc> =
  mongoose.models.PlatformSettings ||
  mongoose.model<IPlatformSettingsDoc>("PlatformSettings", PlatformSettingsSchema);

export default PlatformSettings;
