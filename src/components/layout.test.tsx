// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, Modal } from "./ui";
import { WorkspaceSidebar } from "./workspace-sidebar";
vi.mock("./auth", () => ({ Brand: () => <span>Folio</span> }));
afterEach(() => cleanup());
describe("dialog interaction", () => {
  it("submits a body form from the separate footer action", async () => {
    const saved = vi.fn();
    render(
      <Modal
        title="Edit document"
        onClose={vi.fn()}
        footer={
          <Button form="edit-name" type="submit">
            Save changes
          </Button>
        }
      >
        <form
          id="edit-name"
          onSubmit={(event) => {
            event.preventDefault();
            saved(new FormData(event.currentTarget).get("name"));
          }}
        >
          <label>
            Document name
            <input name="name" defaultValue="Draft" />
          </label>
        </form>
      </Modal>,
    );
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Document name"));
    await user.type(screen.getByLabelText("Document name"), "Final");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(saved).toHaveBeenCalledWith("Final");
  });
  it("blocks escape and close while an operation is running", async () => {
    const close = vi.fn();
    const { rerender } = render(
      <Modal title="Upload" busy onClose={close}>
        <p>Uploading…</p>
      </Modal>,
    );
    const user = userEvent.setup();
    expect(
      (
        screen.getByRole("button", {
          name: "Close dialog",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.keyboard("{Escape}");
    expect(close).not.toHaveBeenCalled();
    rerender(
      <Modal title="Upload" onClose={close}>
        <p>Ready</p>
      </Modal>,
    );
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("keeps back and close as distinct actions", async () => {
    const back = vi.fn(),
      close = vi.fn();
    render(
      <Modal title="Platform sharing" onBack={back} onClose={close}>
        <p>Settings</p>
      </Modal>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Back to document" }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(close).toHaveBeenCalledTimes(1);
  });
});
const user = {
  id: "owner",
  username: "test_member",
  email: "a-long-address-for-a-real-workspace@example.test",
  createdAt: "2026-01-01T00:00:00Z",
};
describe("workspace navigation", () => {
  it("provides labeled navigation and a full account identity on desktop", async () => {
    render(
      <WorkspaceSidebar user={user} open={false} onOpenChange={vi.fn()} />,
    );
    const sidebar = within(
      screen.getByRole("complementary", { name: "Workspace sidebar" }),
    );
    expect(sidebar.getByText(user.email)).toBeTruthy();
    expect(
      sidebar
        .getByRole("link", { name: "All documents" })
        .getAttribute("aria-current"),
    ).toBe("page");
    await userEvent
      .setup()
      .click(sidebar.getByRole("link", { name: "My account" }));
    expect(
      sidebar.getByRole("link", { name: "My account" }).getAttribute("href"),
    ).toBe("/account");
  });
  it("opens a mobile drawer, closes on escape and returns focus to the menu", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            id="workspace-navigation-trigger"
            onClick={() => setOpen(true)}
          >
            Open navigation
          </button>
          <WorkspaceSidebar user={user} open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Harness />);
    const action = userEvent.setup();
    await action.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(
      screen.getByRole("dialog", { name: "Workspace navigation" }),
    ).toBeTruthy();
    await action.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Open navigation" }),
      ),
    );
  });
  it("closes the drawer when following a page link", async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <WorkspaceSidebar user={user} open={open} onOpenChange={setOpen} />
      );
    }
    render(<Harness />);
    const drawer = within(
      screen.getByRole("dialog", { name: "Workspace navigation" }),
    );
    await userEvent
      .setup()
      .click(drawer.getByRole("link", { name: "Sharing guide" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.querySelector('a[href="/sharing-guide"]')).toBeTruthy();
  });
});
