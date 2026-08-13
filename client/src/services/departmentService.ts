import api from './api';

export interface DepartmentData {
  _id?: string;
  name: string;
  code: string;
  description?: string;
  requiresClearance?: boolean;
  displayOrder?: number;
  isActive?: boolean;
}

export const departmentService = {
  async getDepartments() {
    const response = await api.get('/departments');
    return response.data;
  },

  async createDepartment(data: DepartmentData) {
    const response = await api.post('/departments', data);
    return response.data;
  },

  async updateDepartment(id: string, data: Partial<DepartmentData>) {
    const response = await api.put(`/departments/${id}`, data);
    return response.data;
  },

  async toggleDepartmentStatus(id: string) {
    const response = await api.patch(`/departments/${id}/toggle`);
    return response.data;
  }
};
