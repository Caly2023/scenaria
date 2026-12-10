import { type ToolHandler } from "./toolTypes";
import { telemetryService } from "../telemetryService";
import { type WorkflowStage } from "../../types";
import { stageRegistry } from "../../config/stageRegistry";

/**
 * export_project_document
 * Génère et télécharge un document exporté du projet (PDF-like, Markdown, ou JSON structuré).
 * L'agent peut déclencher un export sans intervention manuelle de l'utilisateur.
 */
export const exportProjectDocument: ToolHandler = async (args, context) => {
  const { currentProject, stageContents, characters, locations, addToast } = context;
  const format = ((args.format as string | undefined) ?? "markdown") as "markdown" | "json" | "txt";
  const stage = (args.stage as string | undefined) as WorkflowStage | "all" ?? "all";

  telemetryService.setStatus("export_project_document", "📄", `Compiling ${format} export...`);

  try {
    const { metadata } = currentProject;
    const title = metadata?.title ?? "Untitled Project";
    const timestamp = new Date().toISOString().split("T")[0];

    let content = "";
    let filename = "";

    if (format === "json") {
      interface ExportData {
        metadata: typeof metadata;
        exportedAt: string;
        stages: Record<string, unknown[]>;
      }
      const exportData: ExportData = {
        metadata,
        exportedAt: timestamp,
        stages: {},
      };

      const stagesToExport = stage === "all"
        ? stageRegistry.getAll()
        : [stageRegistry.get(stage)];

      for (const sDef of stagesToExport) {
        if (sDef.collectionName === "characters") {
          exportData.stages[sDef.id] = characters;
        } else if (sDef.collectionName === "locations") {
          exportData.stages[sDef.id] = locations;
        } else {
          exportData.stages[sDef.id] = stageContents[sDef.id] ?? [];
        }
      }

      content = JSON.stringify(exportData, null, 2);
      filename = `${title.replace(/\s+/g, "_")}_${timestamp}.json`;

    } else {
      // Markdown / txt
      const lines: string[] = [];
      lines.push(`# ${title}`);
      lines.push(`*Exporté le ${timestamp}*`);
      lines.push("");

      if (metadata) {
        lines.push("## Métadonnées");
        lines.push(`- **Format**: ${metadata.format ?? "—"}`);
        lines.push(`- **Genre**: ${metadata.genre ?? "—"}`);
        lines.push(`- **Ton**: ${metadata.tone ?? "—"}`);
        lines.push(`- **Durée cible**: ${metadata.targetDuration ?? "—"}`);
        if (metadata.logline) {
          lines.push(`- **Logline**: ${metadata.logline}`);
        }
        lines.push("");
      }

      const stagesToExport = stage === "all"
        ? stageRegistry.getAll()
        : [stageRegistry.get(stage)];

      for (const sDef of stagesToExport) {
        const primitives = sDef.collectionName === "characters"
          ? characters
          : sDef.collectionName === "locations"
          ? locations
          : stageContents[sDef.id] ?? [];

        if (!primitives || primitives.length === 0) continue;

        lines.push(`## ${sDef.id}`);
        lines.push("");

        for (const p of primitives as { title?: string, name?: string, content?: string, description?: string }[]) {
          const heading = p.title || p.name || "";
          if (heading) lines.push(`### ${heading}`);
          if (p.content || p.description) {
            lines.push(p.content || p.description || "");
          }
          lines.push("");
        }
      }

      content = lines.join("\n");
      filename = `${title.replace(/\s+/g, "_")}_${stage === "all" ? "complet" : stage.replace(/\s+/g, "_")}_${timestamp}.${format === "txt" ? "txt" : "md"}`;
    }

    // Trigger browser download
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addToast(`📄 Export téléchargé: ${filename}`, "success");
    telemetryService.setStatus("export_project_document", "✅", `Exported as ${filename}`);
    return { success: true, filename, format, stage };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    telemetryService.setStatus("export_project_document", "❌", "Export failed.");
    return { success: false, error: message };
  }
};

