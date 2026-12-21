import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/common/DataTable";

interface SampleRow {
  id: string;
  name: string;
  code: string;
}

describe("DataTable component", () => {
  it("renders rows and triggers search callback", () => {
    const onSearchChange = vi.fn();

    render(
      <DataTable<SampleRow>
        columns={[
          { key: "name", header: "Name", render: (r) => r.name },
          { key: "code", header: "Code", render: (r) => r.code }
        ]}
        data={[{ id: "1", name: "ABC Textile", code: "TEXTILE" }]}
        rowKey={(r) => r.id}
        searchValue=""
        onSearchChange={onSearchChange}
        searchPlaceholder="Search business..."
      />
    );

    expect(screen.getByText("ABC Textile")).toBeInTheDocument();
    expect(screen.getByText("TEXTILE")).toBeInTheDocument();

    const input = screen.getByPlaceholderText("Search business...");
    fireEvent.change(input, { target: { value: "Jewellery" } });
    expect(onSearchChange).toHaveBeenCalledWith("Jewellery");
  });

  it("renders empty state when data array is empty", () => {
    render(
      <DataTable<SampleRow>
        columns={[{ key: "name", header: "Name", render: (r) => r.name }]}
        data={[]}
        rowKey={(r) => r.id}
        emptyTitle="Nothing here yet"
        emptyDescription="Add your first record"
      />
    );

    expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
  });
});
