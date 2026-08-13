"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateStatus = exports.DepartmentClearanceStatus = exports.NdcRequestStatus = void 0;
var NdcRequestStatus;
(function (NdcRequestStatus) {
    NdcRequestStatus["PENDING"] = "PENDING";
    NdcRequestStatus["IN_PROGRESS"] = "IN_PROGRESS";
    NdcRequestStatus["BLOCKED"] = "BLOCKED";
    NdcRequestStatus["APPROVED"] = "APPROVED";
    NdcRequestStatus["CANCELLED"] = "CANCELLED";
    NdcRequestStatus["REJECTED"] = "REJECTED";
})(NdcRequestStatus || (exports.NdcRequestStatus = NdcRequestStatus = {}));
var DepartmentClearanceStatus;
(function (DepartmentClearanceStatus) {
    DepartmentClearanceStatus["PENDING"] = "PENDING";
    DepartmentClearanceStatus["CLEARED"] = "CLEARED";
    DepartmentClearanceStatus["DUE"] = "DUE";
    DepartmentClearanceStatus["ON_HOLD"] = "ON_HOLD";
    DepartmentClearanceStatus["NOT_APPLICABLE"] = "NOT_APPLICABLE";
})(DepartmentClearanceStatus || (exports.DepartmentClearanceStatus = DepartmentClearanceStatus = {}));
var CertificateStatus;
(function (CertificateStatus) {
    CertificateStatus["VALID"] = "VALID";
    CertificateStatus["REVOKED"] = "REVOKED";
})(CertificateStatus || (exports.CertificateStatus = CertificateStatus = {}));
