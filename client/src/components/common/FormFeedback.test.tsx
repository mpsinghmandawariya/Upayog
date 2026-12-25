import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { FieldError, FormErrorBanner } from "./FormFeedback";

describe("FormFeedback components", () => {
  it("renders accessible FormErrorBanner with all field details and FieldError inline", () => {
    render(
      <LanguageProvider>
        <FormErrorBanner
          error={{
            summary: "Request validation failed — mobile: Mobile must be 10 digits",
            details: [{ field: "mobile", message: "Mobile must be 10 digits" }],
            fieldErrors: { mobile: "Mobile must be 10 digits" }
          }}
          titleEn="Please check your form"
        />
        <FieldError message="Enter item name" />
      </LanguageProvider>
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts.length).toBe(2);
    expect(screen.getByText("Please check your form")).toBeTruthy();
    expect(screen.getByText("Mobile must be 10 digits")).toBeTruthy();
    expect(screen.getByText("Enter item name")).toBeTruthy();
  });
});
