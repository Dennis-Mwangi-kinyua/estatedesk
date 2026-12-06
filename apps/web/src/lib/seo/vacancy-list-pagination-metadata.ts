import type { Metadata } from "next";
import { absoluteUrl, noIndexPageMetadata, publicPageMetadata } from "@/lib/seo";
import {
  buildVacancyPageHref,
  buildVacancyPagination,
  PUBLIC_VACANCY_LIST_PAGE_SIZE,
} from "@/lib/vacancy-pagination";

type VacancyListMetadataInput = {
  page: number;
  totalItems: number;
  title: string;
  description: string;
  hasFilters: boolean;
  filterParams?: Record<string, string | undefined>;
};

export function vacancyListPaginationMetadata({
  page,
  totalItems,
  title,
  description,
  hasFilters,
  filterParams = {},
}: VacancyListMetadataInput): Metadata {
  const pagination = buildVacancyPagination(
    totalItems,
    page,
    PUBLIC_VACANCY_LIST_PAGE_SIZE,
  );

  const path = buildVacancyPageHref("/vacancies", pagination.currentPage, filterParams);
  const metadata = hasFilters || page !== pagination.currentPage ? noIndexPageMetadata : publicPageMetadata;
  const previous =
    pagination.currentPage > 1
      ? absoluteUrl(
          buildVacancyPageHref("/vacancies", pagination.currentPage - 1, filterParams),
        )
      : undefined;
  const next =
    pagination.currentPage < pagination.pageCount
      ? absoluteUrl(
          buildVacancyPageHref("/vacancies", pagination.currentPage + 1, filterParams),
        )
      : undefined;

  return {
    ...metadata({ title, description, path }),
    pagination: {
      previous,
      next,
    },
  };
}