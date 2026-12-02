import IntroPage from "@/components/intro/intro-page";

// La portada lista cursos desde la BD: sin esto Next la prerenderiza en el
// build, el build depende de la BD y los cursos quedan congelados hasta el
// proximo deploy.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "RevoLab",
  description:
    "RevoLab es la plataforma de e-learning diseñada exclusivamente para impulsar el talento de nuestro equipo.",
};

export default function Page() {
  return <IntroPage />;
}
