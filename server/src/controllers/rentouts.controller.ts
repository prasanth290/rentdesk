import type { Request, Response, NextFunction } from "express";
import { storeFile } from "../lib/storage.js";
import {
  listRentouts,
  getRentoutById,
  createRentoutDetails,
  updateRentoutDetails,
  deleteRentout,
  addLineItem,
  updateLineItem,
  deleteLineItem,
  getPricing,
  finalize,
  convertToRentout,
} from "../services/rentouts.service.js";
import { updatePricingInputs } from "../services/pricing.service.js";
import { getBookings } from "../services/calendarBookings.service.js";
import { listExpensesForRentout, createExpenseForRentout } from "../services/expenses.service.js";
import { listDocuments, addDocument, deleteDocument } from "../services/documents.service.js";
import { bookingQuerySchema } from "../schemas/booking.schema.js";
import { z } from "zod";
import {
  createRentoutSchema,
  updateRentoutSchema,
  lineItemInputSchema,
  pricingInputSchema,
  rentoutQuerySchema,
} from "../schemas/rentout.schema.js";

const expenseInputSchema = z.object({
  title: z.string().min(1).optional(),
  expenseDate: z.string(),
  categoryId: z.coerce.number().int().nullable().optional(),
  userId: z.coerce.number().int().nullable().optional(),
  amountCents: z.number().int().positive(),
});

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = rentoutQuerySchema.parse(req.query);
    res.json(await listRentouts(query));
  } catch (err) {
    next(err);
  }
}

/** Legacy calendar-shaped feed, kept for the Calendar Timeline/Month/Agenda views. */
export async function listBookings(req: Request, res: Response, next: NextFunction) {
  try {
    const query = bookingQuerySchema.parse(req.query);
    res.json(await getBookings(query));
  } catch (err) {
    next(err);
  }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try {
    const rentout = await getRentoutById(req.params.id);
    if (!rentout) return res.status(404).json({ error: "Rentout not found" });
    res.json(rentout);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const input = createRentoutSchema.parse(req.body);
    const { type, ...details } = input;
    res.status(201).json(await createRentoutDetails(type, details));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const input = updateRentoutSchema.parse(req.body);
    res.json(await updateRentoutDetails(req.params.id, input));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteRentout(req.params.id, req.auth?.userId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function addItem(req: Request, res: Response, next: NextFunction) {
  try {
    const input = lineItemInputSchema.parse(req.body);
    res.status(201).json(await addLineItem(req.params.id, input));
  } catch (err) {
    next(err);
  }
}

export async function updateItem(req: Request, res: Response, next: NextFunction) {
  try {
    const input = lineItemInputSchema.parse(req.body);
    const lineId = Number(req.params.lineId);
    res.json(await updateLineItem(req.params.id, lineId, input));
  } catch (err) {
    next(err);
  }
}

export async function removeItem(req: Request, res: Response, next: NextFunction) {
  try {
    const lineId = Number(req.params.lineId);
    res.json(await deleteLineItem(req.params.id, lineId));
  } catch (err) {
    next(err);
  }
}

export async function pricing(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getPricing(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function updatePricing(req: Request, res: Response, next: NextFunction) {
  try {
    const input = pricingInputSchema.parse(req.body);
    await updatePricingInputs(req.params.id, input);
    res.json(await getPricing(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function createRent(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await finalize(req.params.id, "rentout"));
  } catch (err) {
    next(err);
  }
}

export async function createQuotation(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await finalize(req.params.id, "quotation"));
  } catch (err) {
    next(err);
  }
}

export async function convert(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await convertToRentout(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function listExpenses(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await listExpensesForRentout(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function addExpense(req: Request, res: Response, next: NextFunction) {
  try {
    const input = expenseInputSchema.parse(req.body);
    res.status(201).json(await createExpenseForRentout(req.params.id, input));
  } catch (err) {
    next(err);
  }
}

export async function listRentoutDocuments(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await listDocuments(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function uploadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    res.status(201).json(await addDocument(req.params.id, await storeFile(file, "documents"), file.originalname));
  } catch (err) {
    next(err);
  }
}

export async function removeDocument(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteDocument(Number(req.params.docId));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
