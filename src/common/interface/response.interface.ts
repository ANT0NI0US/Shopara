export interface IResponse<T = any, Z = any> {
  status?: number;
  message?: string;
  data?: T;
  extra?: Z;
}
