import "./homepage.css";
import SiteNav from "@/components/home/SiteNav";
import Hero from "@/components/home/Hero";
import About from "@/components/home/About";
import Gallery from "@/components/home/Gallery";
import News from "@/components/home/News";
import Admissions from "@/components/home/Admissions";
import Footer from "@/components/home/Footer";
import StickyMobileBar from "@/components/home/StickyMobileBar";

export default function HomePage() {
  return <div className="site-home">
    <a href="#main" className="skip">Skip to content</a>
    <SiteNav />
    <main id="main"><Hero /><About /><Gallery /><News /><Admissions /></main>
    <Footer />
    <StickyMobileBar />
  </div>;
}
