"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const statuses_1 = require("../constants/statuses");
const NdcCertificateSchema = new mongoose_1.Schema({
    certificateNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    ndcRequestId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'NdcRequest', required: true },
    studentId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Student', required: true },
    issuedAt: { type: Date, default: Date.now, required: true },
    issuedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    pdfPath: { type: String },
    status: {
        type: String,
        enum: Object.values(statuses_1.CertificateStatus),
        default: statuses_1.CertificateStatus.VALID,
        required: true
    },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    revocationReason: { type: String },
    isReplaced: { type: Boolean, default: false },
    replacementCertificateId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'NdcCertificate' }
}, { timestamps: true });
NdcCertificateSchema.index({ studentId: 1 });
NdcCertificateSchema.index({ ndcRequestId: 1 });
NdcCertificateSchema.index({ status: 1 });
exports.default = mongoose_1.default.model('NdcCertificate', NdcCertificateSchema);
