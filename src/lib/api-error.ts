import { NextResponse } from "next/server";
import { DatabaseConnectionError } from "@/lib/mongodb";

interface MongoErrorLike {
  code?: number;
  name?: string;
  message?: string;
}

export function handleApiError(error: unknown, fallbackMessage: string) {
  if (error instanceof DatabaseConnectionError) {
    return NextResponse.json(
      { error: error.message, code: "DB_CONNECTION_ERROR" },
      { status: 503 }
    );
  }

  const err = error as MongoErrorLike | null;
  if (err?.code === 11000) {
    return NextResponse.json(
      { error: "A duplicate record already exists.", code: "DUPLICATE_KEY" },
      { status: 409 }
    );
  }

  if (err?.name === "CastError") {
    return NextResponse.json(
      { error: "Invalid identifier provided.", code: "INVALID_ID" },
      { status: 400 }
    );
  }

  if (err?.name === "ValidationError") {
    return NextResponse.json(
      { error: err.message || "Validation failed.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  console.error("[API Error]", fallbackMessage, error);
  return NextResponse.json(
    { error: fallbackMessage, code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
