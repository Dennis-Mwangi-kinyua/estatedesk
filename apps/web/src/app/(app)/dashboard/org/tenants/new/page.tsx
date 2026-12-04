import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { vacancyInquiryWhere } from "@/lib/vacancy-inquiry-workflow";
import { scopedUnitWhere } from "@/lib/permissions/record-scope";
import { requireOrgPermission, requireManagementAccess } from "@/lib/permissions/guards";
import { NewTenantForm } from "./new-tenant-form";

const getCurrentOrgContext = cache(async function getCurrentOrgContext() {
  const session = await requireManagementAccess();

  if (!session.activeOrgId) {
    redirect("/dashboard");
  }

  const organization = await prisma.organization.findFirst({
    where: {
      id: session.activeOrgId,
      deletedAt: null,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      currencyCode: true,
    },
  });

  if (!organization) {
    redirect("/dashboard");
  }

  return organization;
});

function formatUnitTypeLabel(type: string, bedrooms: number | null) {
  if (type === "APARTMENT") {
    return bedrooms ? `${bedrooms} Bedroom Apartment` : "Apartment";
  }

  if (type === "SINGLE_ROOM") {
    return "Single Room";
  }

  return type
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default async function NewTenantPage({ searchParams }: { searchParams: Promise<{ unitId?: string; inquiryId?: string }> }) {
  const org = await getCurrentOrgContext();
  const { unitId, inquiryId } = await searchParams;
  const conversionSession = inquiryId ? await requireOrgPermission("tenants.manage") : null;
  const inquiry = inquiryId && conversionSession ? await prisma.vacancyInquiry.findFirst({
    where: {
      ...vacancyInquiryWhere(org.id, conversionSession.membershipScope, inquiryId),
      status: { notIn: ["CLOSED", "CONVERTED"] },
    },
    select: { id: true, unitId: true, fullName: true, phone: true, email: true },
  }) : null;
  if (inquiryId && !inquiry) notFound();

  const availableUnits = await prisma.unit.findMany({
    where: {
      ...(inquiry ? { ...scopedUnitWhere(org.id, conversionSession?.membershipScope), id: inquiry.unitId } : {}),
      deletedAt: null,
      isActive: true,
      status: "VACANT",
      property: {
        orgId: org.id,
        deletedAt: null,
      },
    },
    orderBy: [
      { property: { name: "asc" } },
      { building: { name: "asc" } },
      { houseNo: "asc" },
    ],
    select: {
      id: true,
      houseNo: true,
      type: true,
      bedrooms: true,
      rentAmount: true,
      depositAmount: true,
      property: {
        select: {
          name: true,
        },
      },
      building: {
        select: {
          name: true,
        },
      },
    },
  });

  const units = availableUnits.map((unit) => ({
    id: unit.id,
    label: [
      unit.property.name,
      unit.building?.name ?? null,
      `Unit ${unit.houseNo}`,
      formatUnitTypeLabel(unit.type, unit.bedrooms),
    ]
      .filter(Boolean)
      .join(" / "),
    rentAmount: Number(unit.rentAmount),
    depositAmount: unit.depositAmount ? Number(unit.depositAmount) : null,
  }));

  if (inquiry && !units.length) notFound();

  return (
    <NewTenantForm
      orgName={org.name}
      currencyCode={org.currencyCode}
      availableUnits={units}
      initialUnitId={inquiry?.unitId ?? unitId}
      inquiry={inquiry}
    />
  );
}