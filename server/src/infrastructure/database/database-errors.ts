import { Prisma } from "@prisma/client";
import { AppError } from "../../errors/app-error";

export const isPrismaUniqueConstraintError = (error: unknown): boolean => {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
};

export const isPrismaForeignKeyError = (error: unknown): boolean => {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003";
};

export const toDatabaseAppError = (error: unknown): AppError => {
  if (error instanceof AppError) {
    return error;
  }

  let code = "Error";
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    code = error.code;
  } else if (error instanceof Prisma.PrismaClientInitializationError) {
    code = error.errorCode ?? error.name;
  } else if (error instanceof Error) {
    code = error.name;
  }

  return new AppError(`Database request failed (${code})`, 500);
};

interface DatabaseOperationOptions {
  keepOriginalError?: (error: unknown) => boolean;
}

export const runDatabaseOperation = async <T>(
  operation: () => Promise<T>,
  options: DatabaseOperationOptions = {}
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (options.keepOriginalError?.(error) === true) {
      throw error;
    }
    throw toDatabaseAppError(error);
  }
};
