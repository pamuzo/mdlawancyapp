"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useActionState, useEffect, useMemo, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  MoreHorizontal,
  X,
  Loader2,
  NotebookPen,
  CircleDollarSignIcon,
  GoalIcon,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetClose,
  SheetFooter,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import {
  cancelBooking,
  CompleteStatus,
  deleteBooking,
} from "@/lib/actions/booking.action";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import Debt from "./debt";
import { formatDate } from "@/lib/utils";
import BookingSheet from "./bookingSheet";
import StatCard from "../stateCard";
import { motion } from "framer-motion";
import { clearSingleDebt } from "@/lib/actions/debt.actions";
import Funding from "./funding";

type customerBookings = {
  id: string;
  userId: string;
  jobType: string;
  jobDetails: string;
  status: string;
  quantity: number;
  totalPrice: number;
  deposit: number;
  balance: number;
  deliveryDate: string;
  createdAt: string;
  paymentMethod: string;
  user: {
    id: string;
    name: string;
    email: string;
    phoneNumber: string | null;
    totalCredit: string;
  };
};

type customer = {
  id: string;
  name: string;
};

const ITEMS_PER_PAGE = 15;

export default function UserBooking({
  customerBookings,
  customer,
  customerDebts,
  customerFunding,
}: {
  customerBookings: customerBookings[];
  customer: customer;
  customerDebts: any[];
  customerFunding: any[];
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [completingBookingId, setCompletingBookingId] = useState<string | null>(
    null,
  );
  const [selectedBooking, setSelectedBooking] =
    useState<customerBookings | null>(null);
  const [detailBooking, setDetailBooking] =
    useState<Parameters<typeof BookingSheet>[0]["selectedBooking"]>(null);

  const [state, formAction, pending] = useActionState(clearSingleDebt, {
    success: false,
    message: "",
    timestamp: 0,
  });

  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.timestamp === 0) return;

    if (state.success) {
      toast.success("Debt cleared successfully");
      setAmount(0);
      setPaymentMethod("");
      setSelectedBooking(null);
      setSheetOpen(false);
      setTimeout(() => {
        router.refresh();
      }, 200);
    } else {
      toast.error(state.message || "Failed to clear debt");
    }
  }, [state, router]);

  // filter bookings based on search and status
  const filteredBookings = useMemo(() => {
    return customerBookings.filter((booking) => {
      const matchesSearch =
        booking.jobType.toLowerCase().includes(search.toLowerCase()) ||
        booking.id.toLowerCase().includes(search.toLowerCase());

      let matchesFilter = true;

      switch (filter) {
        case "PAID":
          matchesFilter = booking.balance <= 0;
          break;

        case "OUTSTANDING":
          matchesFilter = booking.balance > 0;
          break;

        case "PENDING":
        case "IN_PROGRESS":
        case "COMPLETED":
        case "CANCELLED":
          matchesFilter = booking.status === filter;
          break;

        default:
          matchesFilter = true;
      }

      return matchesSearch && matchesFilter;
    });
  }, [customerBookings, search, filter]);

  const totalPages = Math.ceil(filteredBookings.length / ITEMS_PER_PAGE);

  const paginatedBookings = filteredBookings.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  //
  const getPageNumbers = () => {
    const delta = 1; // how many pages around current

    const range: (number | "...")[] = [];

    for (
      let i = Math.max(2, currentPage - delta);
      i <= Math.min(totalPages - 1, currentPage + delta);
      i++
    ) {
      range.push(i);
    }

    if (currentPage - delta > 2) {
      range.unshift("...");
    }

    if (currentPage + delta < totalPages - 1) {
      range.push("...");
    }

    return range;
  };

  // handle complete booking
  const handleCompleteBooking = async (bookingId: string) => {
    setCompletingBookingId(bookingId);

    try {
      const result = await CompleteStatus(bookingId);

      if (result?.success) {
        toast.success("Booking completed successfully");
        router.refresh();
      } else {
        toast.error(result?.message || "Failed to complete booking");
      }
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong");
    } finally {
      setCompletingBookingId(null);
    }
  };

  // handle delete booking
  const handleDeleteBooking = async (booking: customerBookings) => {
    const formData = new FormData();

    formData.append("bookingId", booking.id);
    formData.append("userId", customer.id);
    formData.append("balance", booking.balance.toString());
    formData.append("totalPrice", booking.totalPrice.toString());
    formData.append("quantity", booking.quantity.toString());

    const result = await deleteBooking(undefined, formData);

    if (result.success) {
      toast.success("Booking deleted successfully");
    } else {
      toast.error("Failed to delete booking");
    }
    router.refresh();
  };

  // handle cancel booking
  const handleCancelBooking = async (booking: customerBookings) => {
    const formData = new FormData();

    formData.append("bookingId", booking.id);
    formData.append("userId", customer.id);
    formData.append("balance", booking.balance.toString());
    formData.append("totalPrice", booking.totalPrice.toString());
    formData.append("quantity", booking.quantity.toString());

    const result = await cancelBooking(undefined, formData);

    if (result.success) {
      toast.success("Booking canceled successfully");
    } else {
      toast.error("Failed to cancel booking");
    }
    router.refresh();
  };

  // reset current page to 1 when search or filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, filter]);

  const textColor = ["text-red-600", "text-yellow-600", "text-green-600"];
  const isInvalidAmount = amount === 0;
  const isInvalidPaymentMethod = paymentMethod === "";

  const totalDebits = filteredBookings.reduce(
    (sum, booking) => sum + booking.balance,
    0,
  );

  const pendingBookings = filteredBookings.filter(
    (b) => b.status === "PENDING",
  ).length;

  const completedBookings = filteredBookings.filter(
    (b) => b.status === "COMPLETED",
  ).length;

  return (
    <div
      className={`space-y-6  ${pathname === "/userbooking" && "max-w-7xl mx-auto pt-3  sm:px-6 lg:px-8"}`}
    >
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Bookings
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Track bookings, payments, and outstanding balances.
          </p>
        </div>
      </motion.div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total bookings"
          value={`${filteredBookings.length.toLocaleString()}`}
          icon={NotebookPen}
          description="Total bookings"
          color="bg-primary/10 text-green-600"
        />

        <StatCard
          title="Total Debits"
          value={`₦${totalDebits.toLocaleString()}`}
          icon={CircleDollarSignIcon}
          description="Total revenue"
          color="bg-primary/10 text-primary"
        />

        <StatCard
          title="Total Pending"
          value={`${pendingBookings.toLocaleString()}`}
          icon={ChartNoAxesCombined}
          description="Total pending bookings"
          color="bg-primary/10 text-orange-600"
        />
        <StatCard
          title="Total Completed"
          value={`${completedBookings.toLocaleString()}`}
          icon={GoalIcon}
          description="Total completed bookings"
          color="bg-violet-500/10 text-violet-600"
        />
      </div>
      {/* Table */}

      <Card className="my-4">
        <CardHeader className="border-b bg-background/70 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>All Bookings </CardTitle>
            </div>

            <div className="relative  w-full max-w-xl">
              <Input
                placeholder="Search bookings..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className=" widpr-10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select
              value={filter}
              onValueChange={(value: string | null) =>
                setFilter(value ?? "ALL")
              }
            >
              <SelectTrigger className="md:w-[200px]">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="ALL">All Bookings</SelectItem>

                {/* Status filters */}
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>

                {/* Balance filters */}
                <SelectItem value="PAID">Paid (Balance = 0)</SelectItem>
                <SelectItem value="OUTSTANDING">Outstanding Balance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SN</TableHead>
                  <TableHead>Job Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Deposit</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead
                    className={`text-right ${pathname === "/userbooking" && "hidden"}`}
                  >
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedBookings.map((booking, index) => (
                  <TableRow key={booking.id ?? index}>
                    <TableCell
                      className={`font-medium ${textColor[Level(booking)]}`}
                    >
                      {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setDetailBooking(booking)}
                        className="flex flex-col text-left font-medium hover:cursor-pointer"
                      >
                        {booking.jobType}
                      </button>
                    </TableCell>

                    <TableCell>
                      {completingBookingId === booking.id ? (
                        <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          Processing...
                        </Badge>
                      ) : (
                        <StatusBadge status={booking.status} />
                      )}
                    </TableCell>

                    <TableCell>{booking.quantity}</TableCell>

                    <TableCell className={`${textColor[Level(booking)]}`}>
                      ₦{booking.totalPrice.toLocaleString()}
                    </TableCell>

                    <TableCell className={`${textColor[Level(booking)]}`}>
                      ₦{booking?.deposit?.toLocaleString()}
                    </TableCell>

                    <TableCell className={`${textColor[Level(booking)]}`}>
                      ₦{booking.balance.toLocaleString()}
                    </TableCell>

                    <TableCell>{formatDate(booking.createdAt)}</TableCell>
                    <TableCell>{booking.paymentMethod}</TableCell>

                    <TableCell
                      className={`text-right ${pathname === "/userbooking" && "hidden"}`}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger>
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => setDetailBooking(booking)}
                          >
                            View Details
                          </DropdownMenuItem>

                          {/* to clear the debt */}
                          {booking.balance > 0 && (
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedBooking(booking);
                                setAmount(booking.balance);
                                setPaymentMethod("");
                                setSheetOpen(true);
                              }}
                            >
                              Clear Debt
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            className={
                              ["CANCELLED", "COMPLETED"].includes(
                                booking.status,
                              )
                                ? "hidden"
                                : ""
                            }
                            disabled={completingBookingId === booking.id}
                            onClick={() => handleCompleteBooking(booking.id)}
                          >
                            Completed
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className={
                              ["CANCELLED", "COMPLETED"].includes(
                                booking.status,
                              )
                                ? "hidden"
                                : ""
                            }
                            onClick={() => handleCancelBooking(booking)}
                          >
                            Cancel
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className={
                              ["CANCELLED", "COMPLETED"].includes(
                                booking.status,
                              )
                                ? "hidden"
                                : ""
                            }
                            onClick={() => handleDeleteBooking(booking)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <Pagination className="mt-6">
                <PaginationContent>
                  {/* Previous */}
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage((p) => Math.max(1, p - 1));
                      }}
                    />
                  </PaginationItem>

                  {/* First page */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      isActive={currentPage === 1}
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage(1);
                      }}
                    >
                      1
                    </PaginationLink>
                  </PaginationItem>

                  {/* Left ellipsis + middle pages */}
                  {getPageNumbers().map((page, i) =>
                    page === "..." ? (
                      <PaginationItem key={`ellipsis-${i}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={page}>
                        <PaginationLink
                          href="#"
                          isActive={currentPage === page}
                          onClick={(e) => {
                            e.preventDefault();
                            setCurrentPage(page);
                          }}
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}

                  {/* Last page */}
                  {totalPages > 1 && (
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        isActive={currentPage === totalPages}
                        onClick={(e) => {
                          e.preventDefault();
                          setCurrentPage(totalPages);
                        }}
                      >
                        {totalPages}
                      </PaginationLink>
                    </PaginationItem>
                  )}

                  {/* Next */}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </div>
        </CardContent>

        {/* Clear Debt Sheet */}
        <Sheet
          open={sheetOpen}
          onOpenChange={(open) => {
            console.log("Sheet:", open);
            setSheetOpen(open);

            if (!open) {
              setSelectedBooking(null);
              setPaymentMethod("");
              setAmount(0);
            }
          }}
        >
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Clear Debt</SheetTitle>
              <SheetDescription>
                This action will clear the selected customer's debt.
              </SheetDescription>
            </SheetHeader>
            <div className="grid flex-1 auto-rows-min  px-4">
              <p className="text-sm text-green-500">
                TOTAL CREDIT: ₦
                {Number(selectedBooking?.user.totalCredit).toLocaleString() ||
                  "0"}
              </p>
              <form action={formAction} className="space-y-6 pt-5">
                <Label>Payment Method</Label>

                <Select
                  value={paymentMethod}
                  onValueChange={(value) => {
                    setPaymentMethod(value ?? "");
                    if (value === "CREDIT") {
                      setAmount(
                        Number(selectedBooking?.user?.totalCredit) ?? 0,
                      );
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select payment method" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>

                    <SelectItem value="TRANSFER">Transfer</SelectItem>

                    <SelectItem value="POS">POS</SelectItem>
                    <SelectItem value="CREDIT">Credit</SelectItem>
                  </SelectContent>
                </Select>

                <input
                  type="hidden"
                  name="paymentMethod"
                  value={paymentMethod}
                />
                {isInvalidPaymentMethod && (
                  <p className="text-sm text-red-500">
                    Payment Method is required.
                  </p>
                )}

                <Label>Payment Amount (₦)</Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  // max={selectedBooking?.balance}
                  min={1}
                  required
                  // disabled={paymentMethod === "CREDIT"}
                />
                {/* error if amount is greater than balance */}
                {isInvalidAmount && (
                  <p className="text-sm text-red-500">
                    Payment amount cannot be greater than the outstanding
                    balance.
                  </p>
                )}

                <input
                  type="hidden"
                  name="bookingId"
                  value={selectedBooking?.id ?? ""}
                />
                <input type="hidden" name="userId" value={customer?.id ?? ""} />

                <Label>Balance (₦)</Label>
                <Input
                  id="balance"
                  name="balance"
                  type="number"
                  value={selectedBooking?.balance ?? 0}
                  disabled
                />

                <SheetFooter>
                  <Button type="submit" disabled={pending || isInvalidAmount}>
                    {pending ? "Saving..." : "Save changes"}
                  </Button>
                  <SheetClose>
                    <Button variant="outline">Close</Button>
                  </SheetClose>
                </SheetFooter>
              </form>
            </div>
          </SheetContent>
        </Sheet>
      </Card>
      {/* this is a placeholder for the booking sheet */}
      <BookingSheet
        setSelectedBooking={(booking) => setDetailBooking(booking)}
        selectedBooking={detailBooking}
      />
      {/* this is a placeholder for the list of debts cleared */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Debt debts={customerDebts} />
        <Funding fund={customerFunding} />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    PENDING:
      "bg-yellow-100  text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    IN_PROGRESS:
      "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    COMPLETED:
      "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    CANCELLED: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  };

  return (
    <Badge className={variants[status] ?? "bg-muted text-muted-foreground"}>
      {status}
    </Badge>
  );
}

function Level(booking: customerBookings) {
  return booking.balance > 1 ? 0 : 2;
}
