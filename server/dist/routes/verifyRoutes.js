"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const VerifyController_1 = require("../controllers/VerifyController");
const router = (0, express_1.Router)();
// Rate Limiting: Max 30 public verification requests per 15 minutes per IP
const verifyLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { success: false, status: 'RATE_LIMITED', message: 'Too many verification requests. Please try again later.' }
});
router.post('/', verifyLimiter, VerifyController_1.VerifyController.verifyCertificate);
exports.default = router;
