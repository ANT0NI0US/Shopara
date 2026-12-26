import type { FlattenMaps, HydratedDocument } from "mongoose";

export interface IPaginate<T> {
  totalPages: number;
  docsCount: number;
  currentPage: number;
  limit: number;
  docs: HydratedDocument<T>[] | FlattenMaps<T>[];
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface IPaginateCustom<D> extends Omit<IPaginate<unknown>, "docs"> {
  docs: D[];
}
