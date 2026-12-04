import type {MetadataRoute} from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AnnaGuara",
    short_name: "AnnaGuara",
    description: "Wellbeing and creative workshops in Slovenia.",
    start_url: "/sl",
    display: "standalone",
    background_color: "#FFF8EE",
    theme_color: "#493426",
    icons: [{src: "/favicon.svg", sizes: "any", type: "image/svg+xml"}],
  };
}
