"use server";

import { prisma } from "@/db/prisma";
import { covertToPlainObject } from "../utils";

// get all debt cleared
export async function getDebtCleared() {
  const data = await prisma.debts.findMany({
    // take: 15,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      user: true,
    },
  });
  return covertToPlainObject(data);
}

// get all funding records
export async function getFundingRecords() {
  const data = await prisma.moneyAdded.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      user: true,
    },
  });
  return covertToPlainObject(data);
}

//  to clear single  debt

export async function clearSingleDebt(prevState: any, formData: FormData) {
  try {
    const userId = formData.get("userId") as string;
    const bookingId = formData.get("bookingId") as string;
    const amount = Number(formData.get("amount"));
    const paymentMethod = formData.get("paymentMethod") as string;

    // Validate required fields
    if (!userId || !bookingId || !paymentMethod) {
      return {
        success: false,
        message: "Missing required fields",
      };
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        success: false,
        message: "Invalid payment amount",
      };
    }

    if (!["CREDIT", "CASH", "TRANSFER"].includes(paymentMethod)) {
      return {
        success: false,
        message: "Invalid payment method",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      // Find booking and verify ownership
      const booking = await tx.booking.findFirst({
        where: {
          id: bookingId,
          userId,
        },
        select: {
          id: true,
          balance: true,
        },
      });

      if (!booking) {
        throw new Error("Booking not found.");
      }

      const balance = Number(booking.balance);

      if (balance <= 0) {
        throw new Error("This booking has no outstanding balance.");
      }

      // Calculate actual amount to clear
      let amountToClear = amount;

      if (paymentMethod === "CREDIT") {
        amountToClear = Math.min(amount, balance);
      } else if (amount > balance) {
        throw new Error(
          "Payment amount cannot exceed the outstanding balance.",
        );
      }

      // Create debt/payment record
      const debt = await tx.debts.create({
        data: {
          userId,
          bookingId,
          amount: amountToClear,
          paymentMethod,
        },
      });

      // Update booking balance
      await tx.booking.update({
        where: {
          id: bookingId,
        },
        data: {
          balance: {
            decrement: amountToClear,
          },
        },
      });

      // Update user financial records
      await tx.user.update({
        where: {
          id: userId,
        },
        data: {
          totalCredit: {
            decrement: amountToClear,
          },
          totalDebits: {
            decrement: amountToClear,
          },
        },
      });

      return debt;
    });

    return {
      success: true,
      message: "Debt cleared successfully",
      data: result,
      timestamp: Date.now(),
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.body?.message || error?.message || "Something went wrong",
      timestamp: Date.now(),
    };
  }
}

// export async function clearSingleDebt(prevState: any, formData: FormData) {
//   try {
//     const userId = formData.get("userId") as string;
//     const bookingId = formData.get("bookingId") as string;
//     const amount = Number(formData.get("amount"));
//     const paymentMethod = formData.get("paymentMethod") as string;

//     if (!userId || !bookingId  || !paymentMethod) {
//       return {
//         success: false,
//         message: "Missing required fields",
//       };
//     }

//        if (!Number.isFinite(amount) || amount <= 0) {
//          return {
//            success: false,
//            message: "Invalid payment amount",
//          };
//        }
//         if (!["CREDIT", "CASH", "TRANSFER"].includes(paymentMethod)) {
//           return {
//             success: false,
//             message: "Invalid payment method",
//           };
//         }

//     // Check if the booking exists and get its balance
//     const booking = await prisma.booking.findUnique({
//       where: { id: bookingId },
//       select: {
//         balance: true,
//       },
//     });

//     if (!booking) {
//       return {
//         success: false,
//         message: "Booking not found.",
//         timestamp: new Date().toISOString(),
//       };
//     }

//     // Check if the payment amount exceeds the outstanding booking balance
//     const balance = Number(booking.balance);

//     // let overpaid   = amount - balance;
//     let newBalance = amount;

//     if (paymentMethod === "CREDIT") {
//       if (amount > balance) {
//         newBalance = balance;
//       }
//     } else if (amount > balance) {
//       return {
//         success: false,
//         message: "Payment amount cannot exceed the outstanding balance.",
//         timestamp: Date.now(),
//       };
//     }

//     // Create a new debt entry
//     await prisma.debts.create({
//       data: {
//         userId,
//         bookingId,
//         amount,
//         paymentMethod,
//       },
//     });

//     // Update the booking's balance and the user's totalDebits
//     await prisma.booking.update({
//       where: { id: bookingId },
//       data: {
//         balance: {
//           decrement: newBalance,
//         },
//       },
//     });

//     // Update the user's totalDebits
//     await prisma.user.update({
//       where: { id: userId },
//       data: {
//         totalCredit: {
//           decrement: newBalance,
//         },
//       },
//     });

//     // Update the user's totalDebits
//     await prisma.user.update({
//       where: { id: userId },
//       data: {
//         totalDebits: {
//           decrement: newBalance,
//         },
//       },
//     });

//     return {
//       success: true,
//       message: "Debt cleared successfully",
//       timestamp: Date.now(),
//     };
//   } catch (error: any) {
//     return {
//       success: false,
//       message: error?.body?.message || error?.message || "something want wrong",
//     };
//   }
// }

// clear all debts for a user
export async function clearAllDebts(prevState: any, formData: FormData) {
  try {
    const userId = formData.get("userId") as string;
    const bookingId = formData.get("bookingId") as string;
    const amount = Number(formData.get("amount"));
    const paymentMethod = formData.get("paymentMethod") as string;

    if (!userId || !bookingId || !amount || !paymentMethod) {
      return {
        success: false,
        message: "Missing required fields",
      };
    }

    // Create a new debt entry
    await prisma.debts.create({
      data: {
        userId,
        bookingId,
        amount,
        paymentMethod,
      },
    });

    // Update all bookings for the user to set balance to 0
    await prisma.booking.updateMany({
      where: { userId },
      data: {
        balance: 0,
      },
    });

    // Update the user's totalDebits to 0
    await prisma.user.update({
      where: { id: userId },
      data: {
        totalDebits: {
          decrement: amount,
        },
      },
    });

    return {
      success: true,
      message: "All debts cleared successfully",
      timestamp: Date.now(),
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.body?.message || error?.message || "something want wrong",
    };
  }
}
// Add money to a user's account
export async function addMoney(_prevState: unknown, formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  const amount = Number(formData.get("amount"));
  const paymentMethod = String(formData.get("paymentMethod") ?? "");

  if (!userId || !Number.isFinite(amount) || amount <= 0) {
    return { success: false, message: "Enter a valid amount" };
  }

  if (!paymentMethod) {
    return { success: false, message: "Select a payment method" };
  }

  try {
    await prisma.$transaction([
      prisma.moneyAdded.create({
        data: {
          userId,
          amount,
          paymentMethod,
        },
      }),
      prisma.user.update({
        where: { id: userId },
        data: { totalCredit: { increment: amount } },
      }),
    ]);

    return { success: true, message: "Money added successfully" };
  } catch (error: unknown) {
    console.error("Failed to add money", {
      userId,
      amount,
      paymentMethod,
      error,
    });

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return { success: false, message: "Customer not found" };
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return { success: false, message: "The selected customer is invalid" };
    }

    return {
      success: false,
      message:
        "Could not add money. Please try again or check the server logs.",
    };
  }
}
