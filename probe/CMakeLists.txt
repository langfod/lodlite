cmake_minimum_required(VERSION 3.24)
project(LodProbe VERSION 1.0.0 LANGUAGES CXX)

# In-game diagnostics for lodlite: a localhost socket that answers questions about the loaded world
# (refs, scene graph, LOD shapes), moves the camera and takes screenshots. AE only.
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>DLL")
set(CMAKE_INTERPROCEDURAL_OPTIMIZATION_RELEASE ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

find_package(CommonLibSSE CONFIG REQUIRED)
add_compile_options("/Zc:preprocessor" /utf-8)

find_package(nlohmann_json CONFIG REQUIRED)
find_package(directxtk CONFIG REQUIRED)

add_library(LodProbe SHARED
	src/main.cpp src/Server.cpp src/Commands.cpp src/Inspect.cpp src/Screenshot.cpp)
target_include_directories(LodProbe PRIVATE src)
target_compile_definitions(LodProbe PRIVATE LODPROBE_VERSION="${PROJECT_VERSION}" NOMINMAX WIN32_LEAN_AND_MEAN)
target_compile_options(LodProbe PRIVATE /W4 /permissive- /wd4100 /wd4324)
target_link_options(LodProbe PRIVATE /DEBUG:FULL /PDBALTPATH:LodProbe.pdb)
target_precompile_headers(LodProbe PRIVATE src/PCH.h)
target_link_libraries(LodProbe PRIVATE CommonLibSSE::CommonLibSSE nlohmann_json::nlohmann_json Microsoft::DirectXTK ws2_32)
