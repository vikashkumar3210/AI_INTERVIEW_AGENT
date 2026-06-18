import mongoose, { Document, Model } from 'mongoose';

export interface IBaseRepository<T extends Document> {
  create(item: Partial<T>): Promise<T>;
  findById(id: string, projection?: any, options?: any): Promise<T | null>;
  findOne(filter: any, projection?: any, options?: any): Promise<T | null>;
  find(filter: any, projection?: any, options?: any): Promise<T[]>;
  update(id: string, update: any, options?: any): Promise<T | null>;
  updateMany(filter: any, update: any, options?: any): Promise<any>;
  delete(id: string): Promise<T | null>;
  deleteMany(filter: any): Promise<any>;
  count(filter: any): Promise<number>;
}

export abstract class BaseRepository<T extends Document> implements IBaseRepository<T> {
  protected constructor(protected readonly model: Model<T>) {}

  public async create(item: Partial<T>): Promise<T> {
    return this.model.create(item);
  }

  public async findById(id: string, projection?: any, options?: any): Promise<T | null> {
    return this.model.findById(id, projection, options).exec();
  }

  public async findOne(
    filter: any,
    projection?: any,
    options?: any
  ): Promise<T | null> {
    return this.model.findOne(filter, projection, options).exec();
  }

  public async find(
    filter: any,
    projection?: any,
    options?: any
  ): Promise<T[]> {
    return this.model.find(filter, projection, options).exec();
  }

  public async update(id: string, update: any, options: any = { new: true }): Promise<T | null> {
    return this.model.findByIdAndUpdate(id, update, options).exec();
  }

  public async updateMany(filter: any, update: any, options?: any): Promise<any> {
    return this.model.updateMany(filter, update, options).exec();
  }

  public async delete(id: string): Promise<T | null> {
    return this.model.findByIdAndDelete(id).exec();
  }

  public async deleteMany(filter: any): Promise<any> {
    return this.model.deleteMany(filter).exec();
  }

  public async count(filter: any): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }
}
export default BaseRepository;
