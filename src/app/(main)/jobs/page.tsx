"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { css } from "styled-system/css";
import { Alert, Pager, Spinner } from "@/components/ds";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { useMarketplaceLive } from "@/hooks/useMarketplaceLive";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { JobPostFilters, JobSort } from "@/types/job";
import JobCard from "@/components/jobs/JobCard";
import FiltersSidebar, { Filters, FilterCategory } from "../explore-services/FiltersSidebar";
import ResultsToolbar from "../explore-services/ResultsToolbar";

// The Job Board is built from the same parts as Explore Services (filter panel,
// search + sort toolbar, page frame), so the two pages look and behave the same.
// Search, filters and sorting run on the API.

const BUDGET_MAX = 10000;

const JOB_SORT_OPTIONS: { value: JobSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "deadline", label: "Deadline: Soonest" },
  { value: "budget_desc", label: "Budget: High to Low" },
  { value: "budget_asc", label: "Budget: Low to High" },
];

const defaultFilters = (): Filters => ({
  query: "",
  categories: [],
  budget: [0, BUDGET_MAX],
  delivery: "any",
  rating: "any",
  skills: [],
});

function toApiFilters(f: Filters, sort: JobSort, page: number): JobPostFilters {
  const low = Math.min(...f.budget);
  const high = Math.max(...f.budget);
  return {
    search: f.query,
    category_ids: f.categories.map(Number),
    skill_ids: (f.skills ?? []).map(Number),
    budget_min: low > 0 ? low : undefined,
    budget_max: high < BUDGET_MAX ? high : undefined,
    sort,
    page,
  };
}

/* ── styles (same frame as Explore Services) ── */
const pageCss = css({ minH: "100vh", bg: "page" });
const topBarCss = css({ bg: "#fff", borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline", mb: "32px", py: "16px" });
const containerCss = css({ w: "100%", boxSizing: "border-box", maxW: "1200px", mx: "auto", px: { base: "16px", sm: "24px" } });
const backLinkCss = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  boxSizing: "border-box", minW: "64px", p: "6px 8px", ml: "-4px", borderRadius: "4px",
  color: "ink2", textStyle: "meta", fontWeight: 500, textDecoration: "none", transition: "color .25s",
  _hover: { color: "black", bg: "transparent" },
  "& svg": { display: "block", flexShrink: 0 },
});
const heroCss = css({ textAlign: "center", mb: "32px", py: "16px" });
const heroTitleCss = css({ textStyle: { base: "stat", md: "display" }, fontWeight: 600, color: "black" });
const heroSubCss = css({ textStyle: "lead", color: "ink2" });
const alertWrapCss = css({ mb: "24px" });
const retryBtnCss = css({
  boxSizing: "border-box", minW: "64px", p: "4px 5px", border: "none", borderRadius: "4px",
  bg: "transparent", color: "inherit", textStyle: "ui", fontWeight: 500, cursor: "pointer",
  _hover: { bg: "rgba(0,0,0,0.04)" },
});
const layoutCss = css({ display: "grid", gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "280px minmax(0, 1fr)" }, gap: "32px", pb: "32px" });
const loadingCss = css({ display: "flex", justifyContent: "center", alignItems: "center", minH: "400px", color: "accent" });
const cardList = css({ display: "flex", flexDirection: "column", gap: "14px" });
const pagerWrapCss = css({ display: "flex", justifyContent: "center", mt: "48px" });
const emptyCard = css({
  bg: "surface", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline", borderRadius: "card",
  p: { base: "48px", md: "72px" }, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "16px",
});
const emptyIconWrap = css({
  w: "76px", h: "76px", borderRadius: "50%", bg: "canvas", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  display: "flex", alignItems: "center", justifyContent: "center", color: "ink3",
});
const emptyTitle = css({ textStyle: "title", fontWeight: 600, color: "ink" });
const emptyBody = css({ textStyle: "body", color: "ink2", maxW: "420px" });
const pillBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", m: 0, h: "38px", px: "16px",
  border: "none", borderRadius: "pill", bg: "rgba(0,0,0,0.05)", color: "#000", textStyle: "ui", fontWeight: 500, cursor: "pointer",
  transition: "background-color .25s", _hover: { bg: "rgba(0,0,0,0.1)" }, _focusVisible: { outline: "none", boxShadow: "focusRing" },
});

export default function JobBoardPage() {
  const [filters, setFiltersState] = useState<Filters>(defaultFilters);
  const [sort, setSortState] = useState<JobSort>("newest");
  const [page, setPage] = useState(1);

  // Any change to what is being asked for starts again from page 1.
  const setFilters = (next: Filters | ((f: Filters) => Filters)) => { setFiltersState(next); setPage(1); };
  const setSort = (next: JobSort) => { setSortState(next); setPage(1); };

  useMarketplaceLive("job");

  const { data: refData } = useQuery({
    queryKey: ["job-reference-data"],
    queryFn: async () => {
      const [categories, expertises] = await Promise.all([api.getCategoryTree(), api.getExpertises()]);
      return { categories, expertises };
    },
    staleTime: 5 * 60_000,
  });
  // Groups only, like Explore Services; a ticked group also matches its subcategories and
  // jobs filed on the group itself. "Something else" is left out (search finds those jobs).
  const categories: FilterCategory[] = (refData?.categories ?? [])
    .filter(c => !c.is_catch_all)
    .map(c => ({ id: String(c.id), label: c.name ?? c.category_name }));
  const skills: FilterCategory[] = (refData?.expertises ?? []).map(e => ({ id: String(e.id), label: e.expertise_name }));

  // Typing and dragging the budget slider change `filters` many times a second; the request follows a moment later.
  const applied = useDebouncedValue(filters, 300);
  const apiFilters = toApiFilters(applied, sort, page);

  const { data: jobsResp, isLoading, error, refetch } = useQuery({
    queryKey: qk.jobs.explore(apiFilters as Record<string, unknown>),
    queryFn: () => api.getJobPosts(apiFilters),
    placeholderData: keepPreviousData,
  });
  const jobs = jobsResp?.data ?? [];
  const lastPage = jobsResp?.meta?.last_page ?? 1;
  const total = jobsResp?.meta?.total ?? jobs.length;
  const errMsg = error ? (error instanceof Error ? error.message : "Failed to load jobs.") : null;

  return (
    <div className={pageCss}>
      <div className={topBarCss}>
        <div className={containerCss}>
          <Link href="/" className={backLinkCss}>
            <ChevronLeft size={20} />
            Back to Home
          </Link>
          <div className={heroCss}>
            <h1 className={heroTitleCss}>Job Board</h1>
            <p className={heroSubCss}>Browse open projects from clients across Cambodia, then submit a proposal</p>
          </div>
        </div>
      </div>

      <div className={containerCss}>
        {errMsg && (
          <div className={alertWrapCss}>
            <Alert tone="error" action={<button type="button" className={retryBtnCss} onClick={() => refetch()}>Retry</button>}>{errMsg}</Alert>
          </div>
        )}

        <div className={layoutCss}>
          <FiltersSidebar
            filters={filters}
            onChange={setFilters}
            categories={categories}
            skills={skills}
            budgetMax={BUDGET_MAX}
            showDelivery={false}
            showRating={false}
          />

          <div>
            <ResultsToolbar<JobSort>
              query={filters.query}
              onQueryChange={q => setFilters(f => ({ ...f, query: q }))}
              sort={sort}
              onSortChange={setSort}
              sortOptions={JOB_SORT_OPTIONS}
              searchPlaceholder="Search jobs, skills or categories…"
              noun={total === 1 ? "job" : "jobs"}
              totalShown={jobs.length}
              totalAll={total}
            />

            {isLoading ? (
              <div className={loadingCss}><Spinner size={40} /></div>
            ) : jobs.length === 0 ? (
              <div className={emptyCard}>
                <div className={emptyIconWrap}><Search size={30} /></div>
                <div>
                  <p className={emptyTitle}>No jobs match your filters</p>
                  <p className={emptyBody}>Try another search word, a wider budget, fewer skills or a different category.</p>
                </div>
                <button type="button" onClick={() => setFilters(defaultFilters())} className={pillBtn}>Clear all filters</button>
              </div>
            ) : (
              <>
                <div className={cardList}>{jobs.map(j => <JobCard key={j.id} job={j} />)}</div>
                {lastPage > 1 && (
                  <div className={pagerWrapCss}>
                    <Pager count={lastPage} page={page} onChange={p => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
