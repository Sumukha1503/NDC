"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeUsn = void 0;
const normalizeUsn = (usn) => {
    if (!usn)
        return '';
    return usn.trim().toUpperCase().replace(/\s+/g, '');
};
exports.normalizeUsn = normalizeUsn;
