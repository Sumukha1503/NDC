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
const NdcClearanceSchema = new mongoose_1.Schema({
    ndcRequestId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'NdcRequest', required: true },
    studentId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Student', required: true },
    departmentId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ClearanceDepartment', required: true },
    officerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ClearanceOfficer' },
    status: {
        type: String,
        enum: Object.values(statuses_1.DepartmentClearanceStatus),
        default: statuses_1.DepartmentClearanceStatus.PENDING,
        required: true
    },
    remarks: { type: String },
    dueAmount: { type: Number, default: 0 },
    dueDetails: { type: String },
    reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
}, { timestamps: true });
NdcClearanceSchema.index({ ndcRequestId: 1, departmentId: 1 }, { unique: true });
NdcClearanceSchema.index({ studentId: 1 });
NdcClearanceSchema.index({ departmentId: 1 });
NdcClearanceSchema.index({ status: 1 });
exports.default = mongoose_1.default.model('NdcClearance', NdcClearanceSchema);
