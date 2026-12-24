cmake_minimum_required(VERSION 3.24)
project(lodlite VERSION 0.11.2 LANGUAGES CXX)

# lodlite in game: engine fixes LOD depends on, stand-ins, mid ring, dynamic LOD, and occlusion (SE 1.5.97 + AE/GOG 1.6.x + AE 1.7.x).
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>DLL")
set(CMAKE_INTERPROCEDURAL_OPTIMIZATION_RELEASE ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

find_package(CommonLibSSE CONFIG REQUIRED)
add_compile_options("/Zc:preprocessor" /utf-8)

if(MSVC)
    cmake_path(NORMAL_PATH CMAKE_CURRENT_SOURCE_DIR OUTPUT_VARIABLE _lodlite_src_norm)
    file(TO_NATIVE_PATH "${_lodlite_src_norm}/" _lodlite_trim_win)
    add_compile_options("/d1trimfile:${_lodlite_trim_win}")
endif()

add_commonlibsse_plugin(${PROJECT_NAME}
    NAME ${PROJECT_NAME}
    AUTHOR "Mentally0Unstable"
    USE_ADDRESS_LIBRARY
    MINIMUM_SKSE_VERSION "2.0.1.04"
    SOURCES
    src/main.cpp
    src/engine/LargeRefLod.cpp
    src/engine/TerrainLod.cpp
    src/engine/Frame.cpp
    src/engine/HavokThread.cpp
    src/lod/CloneLoader.cpp
    src/lod/StandIns.cpp
    src/lod/MidRing.cpp
    src/lod/DynamicLod.cpp
    src/lod/DirectionalMaterial.cpp
    src/lod/Occlusion.cpp src/lod/Seasons.cpp
    src/util/Profile.cpp
)


target_include_directories(${PROJECT_NAME} PRIVATE src)
target_compile_definitions(${PROJECT_NAME} PRIVATE NOMINMAX WIN32_LEAN_AND_MEAN)
target_compile_options(${PROJECT_NAME} PRIVATE /W4 /permissive- /wd4100 /wd4324)
target_link_options(${PROJECT_NAME} PRIVATE /DEBUG:FULL /PDBALTPATH:lodlite.pdb)
target_precompile_headers(${PROJECT_NAME} PRIVATE src/PCH.h)
target_link_libraries(${PROJECT_NAME} PRIVATE CommonLibSSE::CommonLibSSE)
